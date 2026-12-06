import { createHash } from 'node:crypto'
import type { Finding } from './model.js'

/** SHA-256 of the input, truncated: stable, short enough for ids and diffs. */
export function stableHash(input: string): string {
  return createHash('sha256').update(input).digest('hex').slice(0, 16)
}

/**
 * Identifies the page or journey a finding belongs to: hash of the URL and
 * the journey name, encoded as a pair so no separator can collide. Step
 * numbers are deliberately excluded here — they are part of the finding id,
 * not the target, so two findings on different steps of the same journey
 * share a target id.
 */
export function targetId(url: string, journey?: string): string {
  return stableHash(JSON.stringify([url, journey ?? null]))
}

export interface FindingIdParts {
  ruleId: string
  /** WCAG criteria numbers; order is normalised so the set defines the id. */
  wcag: readonly string[]
  targetId: string
  /** Journey step number, or -1 for page-level findings. */
  stepIndex: number
  locatorKey: string
}

/**
 * The stable finding id: hash of ruleId, the normalised WCAG set (deduped),
 * the target id, the step index and the locatorKey. The CSS selector and
 * anything else that changes between builds (class names, generated ids,
 * run order, timestamps) must never enter here.
 */
export function findingId(parts: FindingIdParts): string {
  const canonical = [
    parts.ruleId,
    [...new Set(parts.wcag)].sort().join('+'),
    parts.targetId,
    parts.stepIndex.toString(),
    parts.locatorKey,
  ].join('|')
  return `${parts.ruleId}/${stableHash(canonical)}`
}

/** Findings are sorted by id before writing, so report order is deterministic. */
export function sortFindings(findings: readonly Finding[]): Finding[] {
  return [...findings].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}
