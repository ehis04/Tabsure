import { describe, expect, test } from 'vitest'
import { CRITERIA, getCriterion, getRule, RULES } from './map.js'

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

describe('wcag map', () => {
  test('covers every success criterion the engine targets', () => {
    expect([...CRITERIA.keys()].sort()).toEqual([...PLANNED_SC].sort())
  })

  test('every criterion has a title, a level and a well-formed understanding url', () => {
    for (const c of CRITERIA.values()) {
      expect(c.title.length).toBeGreaterThan(0)
      expect(['A', 'AA', 'AAA']).toContain(c.level)
      expect(c.understanding).toMatch(
        /^https:\/\/www\.w3\.org\/WAI\/WCAG22\/Understanding\/[a-z0-9-]+\.html$/u,
      )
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
