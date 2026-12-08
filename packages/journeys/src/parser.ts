import { type Document, isMap, isSeq, parseDocument, Scalar } from 'yaml'
import { type Journey, journeysFileSchema, STEP_TYPES } from './schema.js'

/**
 * The journey parser: YAML with positions kept, then zod validation, then
 * human errors — file, line, what is wrong, and a fix hint. A journey file
 * that fails to parse produces zero journeys and a list of errors; it
 * never throws.
 */

export interface JourneyError {
  /** 1-based line in the source file. */
  line: number
  /** 1-based column. */
  column: number
  /** What is wrong. */
  message: string
  /** How to fix it. */
  hint: string
}

export interface ParseResult {
  journeys: Journey[]
  errors: JourneyError[]
}

interface Ranged {
  range?: [number, number]
}

function offsetToPosition(source: string, offset: number): { line: number; column: number } {
  const before = source.slice(0, offset)
  const line = (before.match(/\n/g) ?? []).length + 1
  const lastNewline = before.lastIndexOf('\n')
  return { line, column: offset - (lastNewline === -1 ? 0 : lastNewline + 1) + 1 }
}

/** Maps a path like ["journeys", 2, "steps", 0, "activate"] to its node range. */
function rangeAtPath(doc: Document, path: readonly PropertyKey[]): [number, number] | undefined {
  let current: unknown = doc.contents
  for (const key of path) {
    let next: unknown
    if (isMap(current)) {
      const pair = current.items.find((p) => p.key instanceof Scalar && p.key.value === key)
      next = pair?.value
    } else if (isSeq(current)) {
      next = current.items[key as number]
    } else {
      break
    }
    if (next === undefined || next === null) break
    current = next
  }
  return (current as Ranged | undefined)?.range
}

/** What each step type's payload looks like, for error hints. */
const STEP_SHAPES: Record<string, string> = {
  activate: 'a target: { role: button, name: "Add to basket" }',
  fill: 'a target plus a value: { role: textbox, name: "Card number", value: "4242 4242 4242 4242" }',
  select: 'a target plus a value: { role: listbox, name: "Delivery", value: "next-day" }',
  check: 'a target: { role: checkbox, name: "Accept terms" }',
  expect_focus_in: 'a target for the container: { role: dialog, name: "Payment" }',
  expect_focus_on: 'a target: { role: button, name: "Pay now" }',
  expect_announcement: '{ contains: "added to basket" }',
  expect_url: '{ matches: "/checkout/review" }',
  expect_visible: 'a target: { role: button, name: "Pay now" }',
  wait_for: '{ visible: { role: button, name: "Continue" } }',
}

function stepHint(path: readonly PropertyKey[]): string {
  // The deepest path element names the failing leaf; the step type is the
  // nearest STEP_TYPES ancestor in the path.
  const stepType = [...path]
    .reverse()
    .find(
      (key): key is string =>
        typeof key === 'string' && (STEP_TYPES as readonly string[]).includes(key),
    )
  if (stepType !== undefined) {
    const shape = STEP_SHAPES[stepType]
    if (shape !== undefined) return `${stepType} takes ${shape}`
  }
  const last = path.at(-1)
  if (last === 'press') {
    return 'press takes a key name: Enter, Tab, Escape, Space, an arrow key or a letter'
  }
  return `valid step types are: ${STEP_TYPES.join(', ')}`
}

function describeIssue(path: readonly PropertyKey[], message: string): string {
  const where = path.length === 0 ? 'the file' : path.map(String).join('.')
  return `${where}: ${message}`
}

export function parseJourneys(source: string): ParseResult {
  const errors: JourneyError[] = []
  const doc = parseDocument(source, { prettyErrors: true })
  for (const yamlError of doc.errors) {
    // yaml may report positions via linePos or only inside the message.
    const linePos = yamlError.linePos?.[0]
    const columnPos = yamlError.linePos?.[1]
    const embedded = /at line (\d+), column (\d+)/u.exec(yamlError.message)
    const line =
      typeof linePos === 'number'
        ? linePos
        : embedded?.[1] !== undefined
          ? Number.parseInt(embedded[1], 10)
          : 1
    const column =
      typeof columnPos === 'number'
        ? columnPos
        : embedded?.[2] !== undefined
          ? Number.parseInt(embedded[2], 10)
          : 1
    errors.push({
      line,
      column,
      message: yamlError.message.split('\n')[0] ?? yamlError.message,
      hint: 'fix the YAML syntax first — indentation and quoting',
    })
  }
  if (errors.length > 0) return { journeys: [], errors }

  // Aliases are allowed: anchors are a legitimate YAML authoring tool,
  // and toJS resolves them into plain data before validation.
  const raw: unknown = doc.toJS()
  const parsed = journeysFileSchema.safeParse(raw)
  if (parsed.success) {
    return {
      journeys: deduplicateNamedJourneys(parsed.data.journeys, errors, source, doc),
      errors,
    }
  }

  for (const issue of parsed.error.issues) {
    const range = rangeAtPath(doc, issue.path)
    const position =
      range !== undefined ? offsetToPosition(source, range[0]) : { line: 1, column: 1 }
    errors.push({
      line: position.line,
      column: position.column,
      message: describeIssue(issue.path, issue.message),
      hint: stepHint(issue.path),
    })
  }
  return { journeys: [], errors }
}

/** Duplicate journey names would make CLI references ambiguous. */
function deduplicateNamedJourneys(
  journeys: Journey[],
  errors: JourneyError[],
  source: string,
  doc: Document,
): Journey[] {
  const seen = new Set<string>()
  const unique: Journey[] = []
  journeys.forEach((journey, index) => {
    if (seen.has(journey.name)) {
      const range = rangeAtPath(doc, ['journeys', index])
      const position =
        range !== undefined ? offsetToPosition(source, range[0]) : { line: 1, column: 1 }
      errors.push({
        line: position.line,
        column: position.column,
        message: `journeys: duplicate journey name "${journey.name}"`,
        hint: 'journey names are how the CLI selects a journey; rename one of them',
      })
      return
    }
    seen.add(journey.name)
    unique.push(journey)
  })
  return unique
}

export function formatErrors(fileName: string, errors: readonly JourneyError[]): string {
  return errors
    .map(
      (error) =>
        `${fileName}:${error.line}:${error.column} — ${error.message}\n  hint: ${error.hint}`,
    )
    .join('\n')
}
