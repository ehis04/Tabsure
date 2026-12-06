import { describe, expect, test } from 'vitest'
import { CRITERIA, getCriterion, getRule, RULES } from './map.js'

/** The SCs Tabsure's own layers target (a subset of the full map). */
const PLANNED_SC = [
  '1.4.4',
  '1.4.10',
  '2.1.1',
  '2.1.2',
  '2.3.3',
  '2.4.3',
  '2.4.7',
  '2.4.11',
  '2.5.3',
  '2.5.8',
  '3.3.1',
  '4.1.2',
  '4.1.3',
]

/** WCAG 2.2 has 86 active success criteria, plus 4.1.1 kept as removed. */
const EXPECTED_TOTAL = 87

/** Verified against the W3C Quick Reference table of contents, 6 Dec 2026. */
const GUIDELINE_COUNTS: Record<string, number> = {
  '1.1': 1,
  '1.2': 9,
  '1.3': 6,
  '1.4': 13,
  '2.1': 4,
  '2.2': 6,
  '2.3': 3,
  '2.4': 13,
  '2.5': 8,
  '3.1': 6,
  '3.2': 6,
  '3.3': 9,
  '4.1': 3,
}

describe('wcag map', () => {
  test('covers the full WCAG 2.2 set', () => {
    expect(CRITERIA.size).toBe(EXPECTED_TOTAL)
    for (const [guideline, count] of Object.entries(GUIDELINE_COUNTS)) {
      for (let i = 1; i <= count; i++) {
        const id = `${guideline}.${i}`
        expect(CRITERIA.has(id), id).toBe(true)
      }
    }
    for (const id of PLANNED_SC) {
      expect(CRITERIA.has(id), id).toBe(true)
    }
  })

  test('every criterion has an id shape, a title, a level and a well-formed understanding url', () => {
    for (const c of CRITERIA.values()) {
      expect(c.id).toMatch(/^\d\.\d\.\d{1,2}$/u)
      expect(c.title.length).toBeGreaterThan(0)
      expect(['A', 'AA', 'AAA']).toContain(c.level)
      expect(c.understanding).toMatch(
        /^https:\/\/www\.w3\.org\/WAI\/WCAG(21|22)\/Understanding\/[a-z0-9-]+\.html$/u,
      )
    }
  })

  test('4.1.1 is kept, flagged as removed in WCAG 2.2, linked to the 2.1 doc', () => {
    const parsing = getCriterion('4.1.1')
    expect(parsing.removedIn22).toBe(true)
    expect(parsing.understanding).toContain('/WCAG21/')
    for (const c of CRITERIA.values()) {
      if (c.id !== '4.1.1') {
        expect(c.removedIn22, c.id).toBeUndefined()
      }
    }
  })

  test('getCriterion throws on unknown ids instead of returning undefined', () => {
    expect(() => getCriterion('9.9.9')).toThrow(/unknown WCAG criterion/)
    expect(() => getRule('walk/nope')).toThrow(/unknown rule/)
  })

  test('every registered rule maps to criteria that exist', () => {
    for (const rule of RULES.values()) {
      for (const id of rule.wcag) {
        expect(() => getCriterion(id)).not.toThrow()
      }
      if (rule.kind === 'violation') {
        expect(rule.wcag.length).toBeGreaterThan(0)
      }
    }
  })
})
