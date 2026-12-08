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
/**
 * Maps a path like ["journeys", 2, "steps", 0, "activate"] to a range.
 * For a missing key (the actual error case), the deepest node that DOES
 * exist is used: an error about a target's missing role points at the
 * target itself, not at line 1.
 */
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

const TARGET_KEYS = ['role', 'name', 'value', 'contains', 'matches', 'visible']

function stepHint(path: readonly PropertyKey[]): string {
  const last = path.at(-1)
  if (typeof last === 'string' && last !== undefined) {
    if (last === 'press') {
      return 'press takes a key name: Enter, Tab, Escape, Space, an arrow key or a letter'
    }
    if (TARGET_KEYS.includes(last)) {
      // The deepest path key is a target key: the step type is its parent.
      const stepType = path.at(-2)
      if (typeof stepType === 'string' && (STEP_TYPES as readonly string[]).includes(stepType)) {
        return `${stepType} takes a target with role and name, e.g. { role: button, name: "Add to basket" }`
      }
    }
    if ((STEP_TYPES as readonly string[]).includes(last)) {
      return `${last} takes a target with role and name, e.g. { role: button, name: "Add to basket" }`
    }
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
    // yaml reports the position inside the message text; either form wins.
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

  const raw: unknown = doc.toJS({ maxAliasCount: 0 })
  const parsed = journeysFileSchema.safeParse(raw)
  if (parsed.success) {
    return { journeys: deduplicateNamedJourneys(parsed.data.journeys, errors), errors }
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
function deduplicateNamedJourneys(journeys: Journey[], errors: JourneyError[]): Journey[] {
  const seen = new Set<string>()
  const unique: Journey[] = []
  for (const journey of journeys) {
    if (seen.has(journey.name)) {
      errors.push({
        line: 1,
        column: 1,
        message: `journeys: duplicate journey name "${journey.name}"`,
        hint: 'journey names are how the CLI selects a journey; rename one of them',
      })
      continue
    }
    seen.add(journey.name)
    unique.push(journey)
  }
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

export { journeySchema, journeysFileSchema } from './schema.js'
