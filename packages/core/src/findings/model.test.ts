import { describe, expect, test } from 'vitest'
import { findingId, sortFindings, targetId } from './id.js'
import { type Finding, findingSchema } from './model.js'

const baseFinding: Finding = {
  id: 'walk/unreachable/abc',
  ruleId: 'walk/unreachable',
  layer: 'walk',
  wcag: ['2.1.1'],
  kind: 'violation',
  severity: 'serious',
  target: { id: 't1', url: 'http://localhost:4173/basket' },
  element: {
    role: 'button',
    name: 'Add to basket',
    locatorKey: 'main>button:"Add to basket"#0',
    selector: '.btn-primary',
  },
  message: 'A keyboard user cannot reach the "Add to basket" button.',
  evidence: [
    { type: 'screenshot', path: 'evidence/x.png', description: 'focus stays on the link above' },
  ],
}

describe('finding schema', () => {
  test('accepts a well-formed finding and infers the type', () => {
    expect(findingSchema.parse(baseFinding)).toEqual(baseFinding)
  })

  test('rejects an unknown severity or layer', () => {
    expect(findingSchema.safeParse({ ...baseFinding, severity: 'catastrophic' }).success).toBe(
      false,
    )
    expect(findingSchema.safeParse({ ...baseFinding, layer: 'rules-lite' }).success).toBe(false)
  })

  test('a violation without a WCAG criterion is rejected', () => {
    const result = findingSchema.safeParse({ ...baseFinding, wcag: [] })
    expect(result.success).toBe(false)
  })

  test('a best-practice finding must not claim a criterion', () => {
    const result = findingSchema.safeParse({ ...baseFinding, kind: 'best-practice' })
    expect(result.success).toBe(false)
  })

  test('a needs-review finding may map a criterion', () => {
    const result = findingSchema.safeParse({ ...baseFinding, kind: 'needs-review' })
    expect(result.success).toBe(true)
  })

  test('a typoed criterion number is rejected', () => {
    const result = findingSchema.safeParse({ ...baseFinding, wcag: ['2.1.99'] })
    expect(result.success).toBe(false)
  })
})

describe('stable ids', () => {
  test('identical inputs give identical ids', () => {
    const parts = {
      ruleId: 'walk/unreachable',
      wcag: ['2.1.1'],
      targetId: 't1',
      stepIndex: -1,
      locatorKey: 'main>button:"Add to basket"#0',
    }
    expect(findingId(parts)).toBe(findingId({ ...parts }))
  })

  test('wcag order does not matter, the set does', () => {
    const a = findingId({
      ruleId: 'r',
      wcag: ['2.1.1', '2.4.3'],
      targetId: 't',
      stepIndex: 1,
      locatorKey: 'k',
    })
    const b = findingId({
      ruleId: 'r',
      wcag: ['2.4.3', '2.1.1'],
      targetId: 't',
      stepIndex: 1,
      locatorKey: 'k',
    })
    const c = findingId({
      ruleId: 'r',
      wcag: ['2.1.1'],
      targetId: 't',
      stepIndex: 1,
      locatorKey: 'k',
    })
    expect(a).toBe(b)
    expect(a).not.toBe(c)
  })

  test('duplicate wcag entries do not change the id', () => {
    const once = findingId({
      ruleId: 'r',
      wcag: ['2.1.1'],
      targetId: 't',
      stepIndex: -1,
      locatorKey: 'k',
    })
    const twice = findingId({
      ruleId: 'r',
      wcag: ['2.1.1', '2.1.1'],
      targetId: 't',
      stepIndex: -1,
      locatorKey: 'k',
    })
    expect(once).toBe(twice)
  })

  test('target ids cannot collide through separators', () => {
    expect(targetId('http://x/a|b', 'c')).not.toBe(targetId('http://x/a', 'b|c'))
    expect(targetId('http://x/a', 'checkout')).not.toBe(targetId('http://x/a|checkout'))
  })

  test('the css selector never enters the id, by construction', () => {
    // findingId's inputs are ruleId, the wcag set, targetId, stepIndex and
    // locatorKey. The selector is not an input, so a rebuild that changes
    // every class name (different selector, same locatorKey) keeps the id.
    const id = findingId({
      ruleId: 'walk/unreachable',
      wcag: ['2.1.1'],
      targetId: targetId('http://localhost:4173/basket'),
      stepIndex: -1,
      locatorKey: 'main>button:"Add to basket"#0',
    })
    expect(id).toMatch(/^walk\/unreachable\/[0-9a-f]{16}$/u)
  })

  test('sortFindings orders by id', () => {
    const ids = ['walk/trap/zzz', 'axe/color-contrast/aaa', 'walk/unreachable/mmm']
    const sorted = sortFindings(ids.map((id) => ({ ...baseFinding, id })))
    expect(sorted.map((f) => f.id)).toEqual([...ids].sort())
  })
})
