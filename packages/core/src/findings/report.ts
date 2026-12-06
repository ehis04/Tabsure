import { createHash } from 'node:crypto'
import { z } from 'zod'
import { findingSchema } from './model.js'

export const toolInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
})
export type ToolInfo = z.infer<typeof toolInfoSchema>

/**
 * The report JSON is the source of truth; every other format (HTML, SARIF,
 * JUnit, Markdown) is generated from it. `schemaVersion` is a literal so a
 * load of an older or newer report fails loudly, and a version bump comes
 * with a migration note in docs/schemas.md.
 */
export const runReportSchemaV1 = z.object({
  schemaVersion: z.literal(1),
  tool: toolInfoSchema,
  /** e.g. { name: "chromium", version: "..." } */
  browser: toolInfoSchema,
  /** axe-core version, present when the rules layer ran. */
  axe: z.string().optional(),
  /** SHA-256 of the canonical JSON of the effective config. */
  configHash: z.string(),
  /** ISO 8601, UTC. Metadata only: timestamps never enter finding ids. */
  startedAt: z.string(),
  endedAt: z.string(),
  findings: z.array(findingSchema),
  /** Required, so the zod model and the published JSON Schema agree. */
  evidenceIndex: z.array(
    z.object({
      path: z.string(),
      sha256: z.string(),
    }),
  ),
})
export type RunReport = z.infer<typeof runReportSchemaV1>

/**
 * Canonical JSON: object keys sorted recursively, so the same config always
 * hashes the same regardless of how it was constructed.
 */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

/** SHA-256 of the canonical JSON of a config. */
export function configHash(config: unknown): string {
  return createHash('sha256').update(canonicalJson(config)).digest('hex')
}

/** The JSON Schema for a v1 report, published at schemas/report.v1.json. */
export function buildReportJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(runReportSchemaV1) as Record<string, unknown>
}
