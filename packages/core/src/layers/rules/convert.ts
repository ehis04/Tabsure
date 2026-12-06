import { findingId, sortFindings, targetId } from '../../findings/id.js'
import { buildLocatorKey } from '../../findings/locator-key.js'
import type { Finding } from '../../findings/model.js'

/**
 * Pure conversion from axe-core results to findings. No browser imports:
 * everything browser-side is gathered by the caller (selector → element info
 * map), so the mapping is unit-testable and deterministic.
 */

/** The subset of axe's result shape the converter reads. */
export interface AxeNodeResult {
  target: readonly (string | readonly string[])[]
  impact?: 'minor' | 'moderate' | 'serious' | 'critical' | null
  html?: string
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

function selectorOf(node: AxeNodeResult): string {
  // axe targets are arrays for frame chains; the innermost selector is the
  // element's own.
  const last = node.target.at(-1)
  if (typeof last === 'string') return last
  const first = node.target[0]
  if (typeof first === 'string') return first
  throw new Error('axe node target has no string selector')
}

export interface ConvertInput {
  url: string
  rules: readonly AxeRuleResult[]
  /** Resolved per selector; missing selectors fall back to unknown-element info. */
  elements: ReadonlyMap<string, ElementInfo>
}

export function convertAxeResults(input: ConvertInput): Finding[] {
  const tid = targetId(input.url)
  const fallbacks = new Map<string, ElementInfo>()
  const findings: Finding[] = []

  for (const rule of input.rules) {
    const wcag = tagsToCriteria(rule.tags)
    for (const node of rule.nodes) {
      const selector = selectorOf(node)
      let info = input.elements.get(selector)
      if (info === undefined) {
        // The element is not in the accessibility tree (axe can report on
        // ignored nodes). A deterministic fallback index keeps ids stable.
        const key = `${rule.id}:${selector}`
        const index = fallbacks.size
        if (!fallbacks.has(key)) {
          fallbacks.set(key, { role: 'unknown', name: '', landmark: 'document', index })
        }
        const fallback = fallbacks.get(key)
        info = fallback ?? { role: 'unknown', name: '', landmark: 'document', index }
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
