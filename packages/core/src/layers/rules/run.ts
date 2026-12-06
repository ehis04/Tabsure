import { createRequire } from 'node:module'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from 'playwright'
import type { Finding } from '../../findings/model.js'
import { type AxeRuleResult, convertAxeResults, isSimpleTarget, targetKeyOf } from './convert.js'
import { describeElements } from './element-info.js'

const require = createRequire(import.meta.url)
/** Reported in every run report; axe-core is a fixed, unmodified dependency. */
export const AXE_VERSION: string = (require('axe-core/package.json') as { version: string }).version

/** WCAG 2.0–2.2 levels A and AA, as the architecture specifies. */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] as const

export interface RulesLayerResult {
  findings: Finding[]
  axeVersion: string
}

function toRuleResult(
  rule: { id: string; help: string; tags: readonly string[] },
  nodes: readonly {
    target: readonly (string | readonly string[])[]
    impact?: 'minor' | 'moderate' | 'serious' | 'critical' | null
  }[],
  status: AxeRuleResult['status'],
): AxeRuleResult {
  return {
    id: rule.id,
    help: rule.help,
    tags: rule.tags,
    status,
    nodes: nodes.map((node) => ({ target: node.target, impact: node.impact ?? null })),
  }
}

/**
 * Layer 1: the rule baseline. Runs axe-core unmodified, converts violations
 * and incomplete results to findings, and enriches each node with role,
 * name, landmark and index from the accessibility tree. Frame chains and
 * shadow-piercing chains are not resolved against the wrong document: they
 * fall back to unknown-element info, deterministically.
 */
export async function runRulesLayer(page: Page, url: string): Promise<RulesLayerResult> {
  const results = await new AxeBuilder({ page }).withTags([...TAGS]).analyze()

  const rules: AxeRuleResult[] = [
    ...results.violations.map((rule) => toRuleResult(rule, rule.nodes, 'violation')),
    ...results.incomplete.map((rule) => toRuleResult(rule, rule.nodes, 'incomplete')),
  ]

  // Only simple single-selector targets can be enriched in the top document.
  const selectors = [
    ...new Set(
      rules.flatMap((rule) =>
        rule.nodes
          .filter((node) => isSimpleTarget(node.target))
          .map((node) => targetKeyOf(node.target)),
      ),
    ),
  ]
  const { infos } = await describeElements(page, selectors)

  const findings = convertAxeResults({ url, rules, elements: infos })
  return { findings, axeVersion: AXE_VERSION }
}
