import { z } from 'zod'
import { CRITERIA } from '../wcag/map.js'

/**
 * The findings model is the product. The zod schemas here are the single
 * source of truth: the TS types are inferred, the JSON Schema is generated
 * from them, and every report validates against the result.
 */

export const layerSchema = z.enum(['rules', 'walk', 'journey', 'state'])
export type Layer = z.infer<typeof layerSchema>

export const findingKindSchema = z.enum(['violation', 'best-practice', 'needs-review'])
export type FindingKind = z.infer<typeof findingKindSchema>

export const severitySchema = z.enum(['blocker', 'serious', 'moderate', 'minor'])
export type Severity = z.infer<typeof severitySchema>

export const evidenceTypeSchema = z.enum([
  'screenshot',
  'focus-path',
  'announcement-log',
  'dom-snippet',
  'overlay',
])
export type EvidenceType = z.infer<typeof evidenceTypeSchema>

export const evidenceRefSchema = z.object({
  type: evidenceTypeSchema,
  /** Relative to the report's evidence directory. */
  path: z.string().min(1),
  /** What the evidence shows, in plain English. */
  description: z.string(),
})
export type EvidenceRef = z.infer<typeof evidenceRefSchema>

export const findingTargetSchema = z.object({
  /** Stable: hash of url and journey name. See `targetId()`. */
  id: z.string().min(1),
  url: z.string(),
  journey: z.string().optional(),
  step: z.number().int().nonnegative().optional(),
})
export type FindingTarget = z.infer<typeof findingTargetSchema>

export const findingElementSchema = z.object({
  role: z.string(),
  name: z.string(),
  /**
   * Role + accessible name + nearest landmark + index among same-name
   * siblings. Survives CSS and class-name changes, so finding IDs stay
   * stable across builds. Never contains a CSS selector.
   */
  locatorKey: z.string(),
  /** Best-effort CSS selector, evidence only: never part of a stable ID. */
  selector: z.string(),
})
export type FindingElement = z.infer<typeof findingElementSchema>

export const findingSchema = z
  .object({
    /** Stable: hash(ruleId, wcag, targetId, stepIndex, locatorKey). See `findingId()`. */
    id: z.string().min(1),
    /** e.g. "walk/unreachable", "state/dialog-focus-not-moved", "axe/color-contrast". */
    ruleId: z.string().min(1),
    layer: layerSchema,
    /** WCAG 2.2 success criterion numbers, e.g. ["2.1.1"]. */
    wcag: z.array(z.string()),
    kind: findingKindSchema,
    severity: severitySchema,
    target: findingTargetSchema,
    element: findingElementSchema,
    /** What a keyboard or screen reader user experiences. */
    message: z.string(),
    evidence: z.array(evidenceRefSchema),
  })
  .superRefine((finding, ctx) => {
    if (finding.kind === 'best-practice' && finding.wcag.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['wcag'],
        message: 'a best-practice finding must not claim a WCAG criterion',
      })
    }
    if (finding.kind === 'violation' && finding.wcag.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['wcag'],
        message: 'a violation must map to at least one WCAG criterion',
      })
    }
    // A typo'd criterion number must fail loudly, like getCriterion does.
    const unknown = finding.wcag.filter((id) => !CRITERIA.has(id))
    if (unknown.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['wcag'],
        message: `unknown WCAG criteria: ${unknown.join(', ')}`,
      })
    }
  })
export type Finding = z.infer<typeof findingSchema>

/** Journey failures are always blockers: the task cannot be completed. */
export const JOURNEY_BLOCKER_RULE_PREFIX = 'journey/'
