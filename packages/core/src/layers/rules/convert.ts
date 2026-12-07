import { findingId, sortFindings, targetId } from '../../findings/id.js'
import { buildLocatorKey } from '../../findings/locator-key.js'
import type { Finding } from '../../findings/model.js'

/**
 * Pure conversion from axe-core results to findings. No browser imports:
 * everything browser-side is gathered by the caller (target key → element
 * info map), so the mapping is unit-testable and deterministic.
 */

/**
 * axe targets come in three shapes:
 * - `["img"]` — one selector in the top document: resolvable.
 * - `["#frame", "#inner"]` — a frame chain: the inner selector belongs to a
 *   different document, so resolving it against the top document would
 *   enrich the finding with an unrelated element. Not resolvable here.
 * - `[["my-widget", "button"]]` — a shadow-piercing chain: same problem.
 * Only the first shape is enriched; the rest fall back deterministically.
 */
export type AxeTarget = readonly (string | readonly string[])[]

/** The subset of axe's result shape the converter reads. */
export interface AxeNodeResult {
  target: AxeTarget
  impact?: 'minor' | 'moderate' | 'serious' | 'critical' | null
}

export interface AxeRuleResult {
  id: string
  help: string
  tags: readonly string[]
  /** 'violation' or 'incomplete' in practice; passes and inapplicables are dropped upstream. */
  status: 'violation' | 'incomplete'
  nodes: readonly AxeNodeResult[]
}

/** Element information resolved through the accessibility tree by the caller. */
export interface ElementInfo {
  role: string
  name: string
  landmark: string
  index: number
}

/**
 * The stable key for a target. Simple selectors stay readable (`img`);
 * frame chains and shadow chains get a canonical serialisation so two runs
 * of the same page produce the same key, and so the evidence field stays
 * honest about what axe pointed at.
 */
export function targetKeyOf(target: AxeTarget): string {
  if (target.length === 1 && typeof target[0] === 'string') {
    return target[0]
  }
  return JSON.stringify(target)
}

/** True when the target is a single selector in the top document. */
export function isSimpleTarget(target: AxeTarget): boolean {
  return target.length === 1 && typeof target[0] === 'string'
}

/** An SC tag like `wcag412` becomes `4.1.2`; level tags (`wcag2a`) are not SCs. */
export function tagsToCriteria(tags: readonly string[]): string[] {
  const criteria: string[] = []
  for (const tag of tags) {
    const match = /^wcag(\d{3,})a*$/u.exec(tag)
    if (match?.[1] === undefined) continue
    const digits = match[1]
    criteria.push(`${digits[0]}.${digits[1]}.${digits.slice(2)}`)
  }
  return [...new Set(criteria)].sort()
}

function toSeverity(impact: AxeNodeResult['impact']): Finding['severity'] {
  // The rules layer never produces blockers: a blocker means a journey could
  // not be completed, which only the journey layer can establish.
  switch (impact) {
    case 'minor':
      return 'minor'
    case 'moderate':
      return 'moderate'
    case 'serious':
    case 'critical':
      return 'serious'
    default:
      return 'moderate'
  }
}

export interface ConvertInput {
  url: string
  rules: readonly AxeRuleResult[]
  /** Resolved per target key; missing keys fall back to unknown-element info. */
  elements: ReadonlyMap<string, ElementInfo>
}

export function convertAxeResults(input: ConvertInput): Finding[] {
  const tid = targetId(input.url)
  // Fallbacks are keyed per target (not per rule): the same element reported
  // by two rules shares one locatorKey. The index counts distinct fallback
  // targets in result order, so repeated runs stay identical.
  const fallbacks = new Map<string, ElementInfo>()
  const findings: Finding[] = []

  for (const rule of input.rules) {
    const wcag = tagsToCriteria(rule.tags)
    for (const node of rule.nodes) {
      const selector = targetKeyOf(node.target)
      let info = input.elements.get(selector)
      if (info === undefined) {
        let existing = fallbacks.get(selector)
        if (existing === undefined) {
          existing = { role: 'unknown', name: '', landmark: 'document', index: fallbacks.size }
          fallbacks.set(selector, existing)
        }
        info = existing
      }
      const locatorKey = buildLocatorKey(info)
      const kind: Finding['kind'] =
        rule.status === 'incomplete'
          ? 'needs-review'
          : wcag.length > 0
            ? 'violation'
            : 'best-practice'
      findings.push({
        id: findingId({
          ruleId: `axe/${rule.id}`,
          wcag,
          targetId: tid,
          stepIndex: -1,
          locatorKey,
        }),
        ruleId: `axe/${rule.id}`,
        layer: 'rules',
        wcag: kind === 'best-practice' ? [] : wcag,
        kind,
        severity: toSeverity(node.impact),
        target: { id: tid, url: input.url },
        element: { role: info.role, name: info.name, locatorKey, selector },
        message: `${rule.help}.`,
        evidence: [],
      })
    }
  }

  return sortFindings(findings)
}
