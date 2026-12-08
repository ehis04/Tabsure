import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { parse } from 'yaml'
import { type CheckResult, checkPage, getRule } from '../../packages/core/src/index.js'
import { type ServedStatic, serveStatic } from './helpers/serve-static.js'

/**
 * The fixture gate: the broken build must produce exactly the findings the
 * defect catalogue promises for the implemented layers, the fixed build
 * none, and repeated runs must be identical. This is the test that keeps
 * every later check honest.
 */

interface Defect {
  id: string
  layer: 'rules' | 'walk' | 'journey' | 'state'
  expectedRule: string
  axeDetectable: boolean
  pages: string[]
}

const catalogue = parse(readFileSync(join(process.cwd(), 'fixtures/defects.yaml'), 'utf8')) as {
  defects: Defect[]
}

const PAGES = ['/', '/products/123', '/basket']

/**
 * The rules the engine currently runs; the gate asserts these only. Each
 * check-landing PR extends the set; a catalogue entry whose expectedRule is
 * not implemented yet is invisible to the gate until its check lands.
 */
const IMPLEMENTED_RULES = new Set([
  'axe/*',
  'walk/unreachable',
  'walk/trap',
  'walk/focus-not-visible',
  'walk/focus-obscured',
  'walk/order',
])

function isImplemented(ruleId: string): boolean {
  return [...IMPLEMENTED_RULES].some((pattern) =>
    pattern.endsWith('/*') ? ruleId.startsWith(pattern.slice(0, -1)) : ruleId === pattern,
  )
}

function expectedRulesFor(page: string): Set<string> {
  const rules = new Set<string>()
  for (const defect of catalogue.defects) {
    if (isImplemented(defect.expectedRule) && defect.pages.includes(page)) {
      rules.add(defect.expectedRule)
    }
  }
  return rules
}

const served: ServedStatic[] = []
let brokenUrl = ''
let fixedUrl = ''

beforeAll(async () => {
  const broken = await serveStatic('fixtures/shop/dist/broken')
  const fixed = await serveStatic('fixtures/shop/dist/fixed')
  served.push(broken, fixed)
  brokenUrl = broken.url
  fixedUrl = fixed.url
})

afterAll(() => {
  for (const s of served) s.server.close()
})

async function runAll(baseUrl: string): Promise<CheckResult[]> {
  const results: CheckResult[] = []
  for (const page of PAGES) {
    results.push(await checkPage(`${baseUrl}${page}`, { toolVersion: 'test' }))
  }
  return results
}

function ruleIds(result: CheckResult): string[] {
  return result.report.findings.map((f) => f.ruleId)
}

test('broken build produces exactly the catalogue findings for the rules layer', async () => {
  for (const page of PAGES) {
    const result = await checkPage(`${brokenUrl}${page}`, { toolVersion: 'test' })
    // Unique rule ids: how many times one rule fires (nine low-contrast
    // prices) is the determinism test's business, not the catalogue's.
    const uniqueRuleIds = [...new Set(ruleIds(result))].sort()
    expect(uniqueRuleIds, `page ${page}`).toEqual([...expectedRulesFor(page)].sort())
    for (const finding of result.report.findings) {
      // Kinds must match the rule registry: violations for most rules,
      // needs-review for heuristics like walk/order. axe rules are never
      // registered — they are converted straight from axe's own results —
      // so their kind is asserted directly.
      const expectedKinds = finding.ruleId.startsWith('axe/')
        ? ['violation', 'needs-review', 'best-practice']
        : [getRule(finding.ruleId).kind]
      expect(expectedKinds, `${finding.ruleId} on ${page}`).toContain(finding.kind)
    }
  }
})

test('fixed build produces no findings on any page', async () => {
  for (const page of PAGES) {
    const result = await checkPage(`${fixedUrl}${page}`, { toolVersion: 'test' })
    expect(ruleIds(result), `page ${page}`).toEqual([])
    expect(result.failingCount).toBe(0)
  }
})

test('five repeated runs produce identical finding id sets', async () => {
  const runs: string[][] = []
  for (let i = 0; i < 5; i++) {
    const results = await runAll(brokenUrl)
    // No re-sorting here on purpose: checkPage returns findings sorted by
    // id, so this also pins the engine's sorted-output contract.
    runs.push(results.flatMap((r) => r.report.findings.map((f) => f.id)))
  }
  const first = runs[0]
  if (first === undefined) throw new Error('no runs recorded')
  for (const run of runs) {
    expect(run).toEqual(first)
  }
  expect(first.length).toBeGreaterThan(0)
}, 300_000)

test('gate a: every seeded walk defect is found and at least four are invisible to axe', async () => {
  // Gate A, per the roadmap: every seeded keyboard defect found; zero
  // violations on the fixed build (covered by the fixed-build test); at
  // least four walk defects that axe-core misses. The catalogue is the
  // ground truth, so the axe-blind set is derived, not counted by hand.
  const walkDefects = catalogue.defects.filter((defect) => defect.layer === 'walk')
  const axeBlind = walkDefects.filter((defect) => defect.axeDetectable === false)

  // Shown in the gate output, as the roadmap requires. Raw stdout, not
  // console.log — vitest suppresses console output for passing tests.
  process.stdout.write(
    `\ngate a: ${axeBlind.length} walk defects that axe-core alone cannot detect: ` +
      `${axeBlind.map((defect) => `${defect.id} -> ${defect.expectedRule}`).join(', ')}\n\n`,
  )
  expect(axeBlind.length).toBeGreaterThanOrEqual(4)

  // Every walk defect's rule must actually fire on the broken build, on at
  // least one of its pages — the per-page test proves this per page; here
  // it is asserted against the union of pages for the record.
  const brokenFindings = new Set<string>()
  for (const page of PAGES) {
    const result = await checkPage(`${brokenUrl}${page}`, { toolVersion: 'gate-a' })
    for (const finding of result.report.findings) {
      brokenFindings.add(finding.ruleId)
    }
  }
  for (const defect of walkDefects) {
    expect(brokenFindings.has(defect.expectedRule), defect.id).toBe(true)
  }

  // The axe-blind rules must all be Tabsure's own: none starts with axe/.
  for (const defect of axeBlind) {
    expect(defect.expectedRule.startsWith('axe/')).toBe(false)
  }
})
