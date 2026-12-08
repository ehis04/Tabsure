import { z } from 'zod'

/**
 * The journey format, version 1: a small YAML file that describes a task
 * the way a keyboard or screen reader user performs it — every control
 * located by role and accessible name, every operation by key press.
 *
 * The zod schemas are the single source of truth: the TS types are
 * inferred and the published JSON Schema is generated from them.
 */

export const targetSchema = z.object({
  /** ARIA role, e.g. "button", "link", "textbox", "dialog". */
  role: z.string().min(1, 'a target needs a role, e.g. button, link, textbox'),
  /** The accessible name the control exposes. */
  name: z
    .string()
    .min(1, 'a target needs an accessible name — the text a screen reader would announce'),
})

export const KEY_PATTERN =
  /^(Enter|Tab|Escape|Space|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|PageUp|PageDown|Backspace|Delete|[A-Z])$/

export const STEP_TYPES = [
  'activate',
  'fill',
  'select',
  'check',
  'press',
  'expect_focus_in',
  'expect_focus_on',
  'expect_announcement',
  'expect_url',
  'expect_visible',
  'wait_for',
] as const

export type StepType = (typeof STEP_TYPES)[number]

const pressSchema = z.string().regex(KEY_PATTERN, 'press takes a key name')
const announcementSchema = z.object({ contains: z.string().min(1) })
const urlSchema = z.object({ matches: z.string().min(1) })

/**
 * A step is exactly one key: the step type, whose value is the target
 * (and for fill/select, also a value). Validation errors therefore point
 * at the step type's own line and column, not at the whole step.
 */
export const stepSchema = z.looseObject({}).superRefine((step, ctx) => {
  const keys = Object.keys(step)
  if (keys.length === 0) {
    ctx.addIssue({
      code: 'custom',
      path: [],
      message: 'a step must have exactly one key, the step type',
    })
    return
  }
  const key = keys[0]
  if (key === undefined) return
  if (keys.length > 1) {
    ctx.addIssue({
      code: 'custom',
      path: [key],
      message: 'a step must have exactly one key — split this into two steps',
    })
    return
  }
  if (!(STEP_TYPES as readonly string[]).includes(key)) {
    ctx.addIssue({
      code: 'custom',
      path: [key],
      message: `unknown step type "${key}"`,
    })
    return
  }
  const value: unknown = step[key]
  const outcome =
    key === 'press'
      ? pressSchema.safeParse(value)
      : key === 'expect_announcement'
        ? announcementSchema.safeParse(value)
        : key === 'expect_url'
          ? urlSchema.safeParse(value)
          : key === 'wait_for'
            ? z.object({ visible: targetSchema }).safeParse(value)
            : key === 'fill' || key === 'select'
              ? targetSchema.extend({ value: z.string() }).safeParse(value)
              : targetSchema.safeParse(value)
  if (!outcome.success) {
    for (const issue of outcome.error.issues) {
      ctx.addIssue({
        code: 'custom',
        path: [key, ...issue.path],
        message: issue.message,
      })
    }
  }
})

export type Step = { [K in StepType]?: unknown }

export const journeySchema = z.object({
  name: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'journey names are kebab-case, used as CLI references'),
  start: z.string().regex(/^\//, 'start is a path from the site root, e.g. /products/123'),
  steps: z.array(stepSchema).min(1, 'a journey needs at least one step'),
})

export const journeysFileSchema = z.object({
  version: z.literal(1),
  journeys: z.array(journeySchema).min(1, 'the file needs at least one journey'),
})

export type Journey = z.infer<typeof journeySchema>
export type JourneysFile = z.infer<typeof journeysFileSchema>

/** The published JSON Schema for the v1 journey format. */
export function buildJourneysJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(journeysFileSchema) as Record<string, unknown>
}
