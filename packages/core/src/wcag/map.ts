import type { Layer } from '../findings/model.js'

/**
 * The only place WCAG mappings live. Criteria metadata (number, title,
 * level, Understanding URL) and the registry of Tabsure's own rule ids.
 * Layer 1 (axe) converts axe's own tags and never appears here.
 */

export interface WcagCriterion {
  /** e.g. "2.1.1" */
  id: string
  title: string
  level: 'A' | 'AA' | 'AAA'
  understanding: string
}

export const CRITERIA: ReadonlyMap<string, WcagCriterion> = new Map([
  ['1.4.4', criterion('1.4.4', 'Resize Text', 'AA', 'resize-text')],
  ['1.4.10', criterion('1.4.10', 'Reflow', 'AA', 'reflow')],
  ['2.1.1', criterion('2.1.1', 'Keyboard', 'A', 'keyboard')],
  ['2.1.2', criterion('2.1.2', 'No Keyboard Trap', 'A', 'no-keyboard-trap')],
  [
    '2.3.3',
    criterion('2.3.3', 'Animation from Interactions', 'AAA', 'animation-from-interactions'),
  ],
  ['2.4.3', criterion('2.4.3', 'Focus Order', 'A', 'focus-order')],
  ['2.4.7', criterion('2.4.7', 'Focus Visible', 'AA', 'focus-visible')],
  [
    '2.4.11',
    criterion('2.4.11', 'Focus Not Obscured (Minimum)', 'AA', 'focus-not-obscured-minimum'),
  ],
  ['2.5.3', criterion('2.5.3', 'Label in Name', 'A', 'label-in-name')],
  ['2.5.8', criterion('2.5.8', 'Target Size (Minimum)', 'AA', 'target-size-minimum')],
  ['3.3.1', criterion('3.3.1', 'Error Identification', 'A', 'error-identification')],
  ['4.1.2', criterion('4.1.2', 'Name, Role, Value', 'A', 'name-role-value')],
  ['4.1.3', criterion('4.1.3', 'Status Messages', 'AA', 'status-messages')],
])

function criterion(id: string, title: string, level: 'A' | 'AA' | 'AAA', slug: string) {
  return {
    id,
    title,
    level,
    understanding: `https://www.w3.org/WAI/WCAG22/Understanding/${slug}.html`,
  } satisfies WcagCriterion
}

/** Throws on an unknown criterion: typos must fail loudly, not pass silently. */
export function getCriterion(id: string): WcagCriterion {
  const found = CRITERIA.get(id)
  if (found === undefined) {
    throw new Error(`unknown WCAG criterion: ${id}`)
  }
  return found
}

export interface RuleDefinition {
  /** e.g. "walk/unreachable" */
  id: string
  layer: Layer
  /** WCAG criteria the rule maps to; empty only for best-practice rules. */
  wcag: readonly string[]
  kind: 'violation' | 'best-practice' | 'needs-review'
}

/**
 * Tabsure's own rules, registered as checks land (axe rules are converted
 * directly from axe results and never registered here).
 */
export const RULES: ReadonlyMap<string, RuleDefinition> = new Map()

/** Throws on an unknown rule id. */
export function getRule(id: string): RuleDefinition {
  const found = RULES.get(id)
  if (found === undefined) {
    throw new Error(`unknown rule: ${id}`)
  }
  return found
}
