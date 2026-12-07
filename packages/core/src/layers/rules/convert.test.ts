import { describe, expect, test } from 'vitest'
import { findingSchema } from '../../findings/model.js'
import {
  type AxeRuleResult,
  convertAxeResults,
  type ElementInfo,
  tagsToCriteria,
} from './convert.js'

const info: ElementInfo = { role: 'image', name: '', landmark: 'main', index: 0 }

describe('tagsToCriteria', () => {
  test('turns SC tags into criterion numbers', () => {
    expect(tagsToCriteria(['wcag2a', 'wcag111', 'best-practice'])).toEqual(['1.1.1'])
    expect(tagsToCriteria(['wcag412', 'wcag2a'])).toEqual(['4.1.2'])
    expect(tagsToCriteria(['wcag1410', 'wcag2aa'])).toEqual(['1.4.10'])
  })

  test('deduplicates and sorts', () => {
    expect(tagsToCriteria(['wcag412', 'wcag111', 'wcag247'])).toEqual(['1.1.1', '2.4.7', '4.1.2'])
  })

  test('level tags alone map to nothing', () => {
    expect(tagsToCriteria(['wcag2aa', 'wcag22aa', 'cat.color'])).toEqual([])
  })
})

describe('convertAxeResults', () => {
  test('a violation becomes a rules-layer finding with axe/<id>', () => {
    const [finding] = convertAxeResults({
      url: 'http://localhost:4173/',
      rules: [
        {
          id: 'image-alt',
          help: 'Ensure img elements have an alt attribute',
          tags: ['wcag2a', 'wcag111'],
          status: 'violation',
          nodes: [{ target: ['img'], impact: 'serious' }],
        },
      ],
      elements: new Map([['img', info]]),
    })

    expect(finding?.ruleId).toBe('axe/image-alt')
    expect(finding?.layer).toBe('rules')
    expect(finding?.wcag).toEqual(['1.1.1'])
    expect(finding?.kind).toBe('violation')
    expect(finding?.severity).toBe('serious')
    expect(finding?.element.role).toBe('image')
    expect(finding?.element.locatorKey).toBeDefined()
    expect(finding?.message).toBe('Ensure img elements have an alt attribute.')
    expect(findingSchema.safeParse(finding).success).toBe(true)
  })

  test('an incomplete result becomes needs-review, never a violation', () => {
    const [finding] = convertAxeResults({
      url: 'u',
      rules: [
        {
          id: 'color-contrast',
          help: 'Ensure the contrast meets thresholds',
          tags: ['wcag2aa', 'wcag143'],
          status: 'incomplete',
          nodes: [{ target: ['#p'], impact: 'moderate' }],
        },
      ],
      elements: new Map(),
    })
    expect(finding?.kind).toBe('needs-review')
    expect(finding?.wcag).toEqual(['1.4.3'])
  })

  test('a violation without an SC tag is best-practice with no criterion claimed', () => {
    const [finding] = convertAxeResults({
      url: 'u',
      rules: [
        {
          id: 'region',
          help: 'Ensure all content is in a landmark region',
          tags: ['best-practice'],
          status: 'violation',
          nodes: [{ target: ['div'], impact: 'moderate' }],
        },
      ],
      elements: new Map(),
    })
    expect(finding?.kind).toBe('best-practice')
    expect(finding?.wcag).toEqual([])
    expect(findingSchema.safeParse(finding).success).toBe(true)
  })

  test('unresolved selectors fall back deterministically', () => {
    const rules = [
      {
        id: 'image-alt',
        help: 'h',
        tags: ['wcag111'],
        status: 'violation' as const,
        nodes: [
          { target: ['img.a'] as const, impact: 'serious' as const },
          { target: ['img.b'] as const, impact: 'serious' as const },
        ],
      },
    ]
    const first = convertAxeResults({ url: 'u', rules, elements: new Map() })
    const second = convertAxeResults({ url: 'u', rules, elements: new Map() })
    expect(first.map((f) => f.id)).toEqual(second.map((f) => f.id))
    expect(first).toHaveLength(2)
    expect(new Set(first.map((f) => f.id)).size).toBe(2)
    expect(first.every((f) => f.element.role === 'unknown')).toBe(true)
  })

  test('findings are sorted by id', () => {
    const converted = convertAxeResults({
      url: 'u',
      rules: [
        {
          id: 'b-rule',
          help: 'h',
          tags: ['wcag111'],
          status: 'violation',
          nodes: [{ target: ['x'] }],
        },
        {
          id: 'a-rule',
          help: 'h',
          tags: ['wcag111'],
          status: 'violation',
          nodes: [{ target: ['y'] }],
        },
      ],
      elements: new Map(),
    })
    const ids = converted.map((f) => f.id)
    expect(ids).toEqual([...ids].sort())
  })

  test('critical impact maps to serious: the rules layer cannot produce blockers', () => {
    const [finding] = convertAxeResults({
      url: 'u',
      rules: [
        {
          id: 'r',
          help: 'h',
          tags: ['wcag111'],
          status: 'violation',
          nodes: [{ target: ['x'], impact: 'critical' }],
        },
      ],
      elements: new Map(),
    })
    expect(finding?.severity).toBe('serious')
  })
})

describe('multi-part targets', () => {
  test('a frame chain falls back deterministically without throwing', () => {
    const rules: AxeRuleResult[] = [
      {
        id: 'button-name',
        help: 'Ensure buttons have discernible text',
        tags: ['wcag2a', 'wcag412'],
        status: 'violation',
        nodes: [{ target: ['#frame', '#inner-btn'], impact: 'serious' }],
      },
    ]
    const first = convertAxeResults({ url: 'u', rules, elements: new Map() })
    const second = convertAxeResults({ url: 'u', rules, elements: new Map() })
    expect(first.map((f) => f.id)).toEqual(second.map((f) => f.id))
    expect(first[0]?.element.role).toBe('unknown')
    expect(first[0]?.element.selector).toBe('["#frame","#inner-btn"]')
    expect(first[0]?.wcag).toEqual(['4.1.2'])
  })

  test('a shadow-piercing chain falls back deterministically without throwing', () => {
    const rules: AxeRuleResult[] = [
      {
        id: 'button-name',
        help: 'Ensure buttons have discernible text',
        tags: ['wcag2a', 'wcag412'],
        status: 'violation',
        nodes: [{ target: [['my-widget', 'button']], impact: 'serious' }],
      },
    ]
    const converted = convertAxeResults({ url: 'u', rules, elements: new Map() })
    expect(converted[0]?.element.role).toBe('unknown')
    expect(converted[0]?.element.selector).toBe('[["my-widget","button"]]')
  })

  test('the same fallback target reported by two rules shares one locatorKey', () => {
    const rules: AxeRuleResult[] = [
      {
        id: 'rule-a',
        help: 'h',
        tags: ['wcag412'],
        status: 'violation',
        nodes: [{ target: ['#frame', '#inner'] }],
      },
      {
        id: 'rule-b',
        help: 'h',
        tags: ['wcag412'],
        status: 'violation',
        nodes: [{ target: ['#frame', '#inner'] }],
      },
    ]
    const converted = convertAxeResults({ url: 'u', rules, elements: new Map() })
    expect(converted[0]?.element.locatorKey).toBe(converted[1]?.element.locatorKey)
    expect(converted[0]?.id).not.toBe(converted[1]?.id)
  })

  test('distinct fallback targets get distinct indexes and ids', () => {
    const rules: AxeRuleResult[] = [
      {
        id: 'button-name',
        help: 'h',
        tags: ['wcag412'],
        status: 'violation',
        nodes: [{ target: ['#frame-a', '#x'] }, { target: ['#frame-b', '#x'] }],
      },
    ]
    const converted = convertAxeResults({ url: 'u', rules, elements: new Map() })
    expect(new Set(converted.map((f) => f.id)).size).toBe(2)
    expect(converted[0]?.element.locatorKey).not.toBe(converted[1]?.element.locatorKey)
  })
})
