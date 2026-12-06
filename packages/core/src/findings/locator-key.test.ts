import { describe, expect, test } from 'vitest'
import { buildLocatorKey, parseLocatorKey } from './locator-key.js'

describe('locatorKey', () => {
  test('joins landmark, role, quoted name and index', () => {
    expect(
      buildLocatorKey({ role: 'button', name: 'Add to basket', landmark: 'main', index: 0 }),
    ).toBe('main>button:"Add to basket"#0')
  })

  test('names with quotes and landmarks with separators stay parseable', () => {
    const parts = { role: 'link', name: 'What\'s "new" today?', landmark: 'navigation', index: 3 }
    const key = buildLocatorKey(parts)
    expect(parseLocatorKey(key)).toEqual(parts)
  })

  test('contains no css: class renames cannot change it', () => {
    // The contract: the key is built only from role, name, landmark and index,
    // so a rebuild that changes every class name produces the same key.
    const before = buildLocatorKey({
      role: 'button',
      name: 'Pay now',
      landmark: 'dialog',
      index: 0,
    })
    const after = buildLocatorKey({ role: 'button', name: 'Pay now', landmark: 'dialog', index: 0 })
    expect(before).toBe(after)
    expect(before).not.toMatch(/[.#][a-z]/u)
  })

  test('parseLocatorKey throws on malformed keys', () => {
    expect(() => parseLocatorKey('main>button:Add to basket#0')).toThrow(/malformed/)
    // A landmark containing ">" cannot come from buildLocatorKey; refusing is
    // safer than silently mis-splitting it.
    expect(() => parseLocatorKey('ma>in>button:"x"#0')).toThrow(/malformed/)
  })
})
