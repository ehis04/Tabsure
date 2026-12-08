import { describe, expect, test } from 'vitest'
import { formatErrors, parseJourneys } from './parser.js'

const VALID = `version: 1
journeys:
  - name: checkout
    start: /products/123
    steps:
      - activate: { role: button, name: "Add to basket" }
      - expect_announcement: { contains: "added to basket" }
      - press: Enter
      - expect_url: { matches: "/checkout/review" }
`

describe('journey parser', () => {
  test('parses a valid file with no errors', () => {
    const result = parseJourneys(VALID)
    expect(result.errors).toEqual([])
    expect(result.journeys).toHaveLength(1)
    expect(result.journeys[0]?.name).toBe('checkout')
    expect(result.journeys[0]?.steps).toHaveLength(4)
  })

  test('yaml syntax errors carry the position the yaml parser reports', () => {
    const result = parseJourneys('version: 1\njourneys:\n  - name: [broken\n')
    expect(result.journeys).toEqual([])
    expect(result.errors[0]?.line).toBeGreaterThanOrEqual(3)
    expect(result.errors[0]?.hint).toContain('YAML syntax')
  })

  test('a target without a role points at the step line with a hint', () => {
    const source = `version: 1
journeys:
  - name: checkout
    start: /products/123
    steps:
      - activate: { name: "Add to basket" }
`
    const result = parseJourneys(source)
    expect(result.journeys).toEqual([])
    const error = result.errors[0]
    if (error === undefined) throw new Error('missing error')
    // The target flow map starts on the step's own line: line 6.
    expect(error.line).toBe(6)
    expect(error.column).toBeGreaterThan(0)
    expect(error.message).toContain('role')
    expect(error.hint).toContain('activate takes a target: { role: button, name: "Add to basket" }')
  })

  test('an unknown step type hints at the valid vocabulary', () => {
    const source = `version: 1
journeys:
  - name: checkout
    start: /products/123
    steps:
      - click: { role: button, name: "Go" }
`
    const result = parseJourneys(source)
    const error = result.errors[0]
    if (error === undefined) throw new Error('missing error')
    expect(error.line).toBe(6)
    expect(error.hint).toContain('valid step types are')
    expect(error.hint).toContain('activate')
  })

  test('a bad press key gets the key vocabulary hint', () => {
    const source = `version: 1
journeys:
  - name: checkout
    start: /
    steps:
      - press: poke
`
    const result = parseJourneys(source)
    const error = result.errors[0]
    if (error === undefined) throw new Error('missing error')
    expect(error.line).toBe(6)
    expect(error.hint).toContain('press takes a key name')
  })

  test('journey names must be kebab-case paths', () => {
    const source = `version: 1
journeys:
  - name: Checkout!
    start: /products/123
    steps:
      - press: Enter
`
    const result = parseJourneys(source)
    expect(result.errors[0]?.message).toContain('kebab-case')
  })

  test('start must be a root path', () => {
    const source = `version: 1
journeys:
  - name: checkout
    start: products
    steps:
      - press: Enter
`
    const result = parseJourneys(source)
    expect(result.errors[0]?.message).toContain('start is a path from the site root')
  })

  test('empty steps are refused with a message', () => {
    const source = `version: 1
journeys:
  - name: checkout
    start: /
    steps: []
`
    const result = parseJourneys(source)
    expect(result.errors[0]?.message).toContain('at least one step')
  })

  test('duplicate journey names are an error', () => {
    const source = `version: 1
journeys:
  - name: checkout
    start: /
    steps:
      - press: Enter
  - name: checkout
    start: /basket
    steps:
      - press: Enter
`
    const result = parseJourneys(source)
    expect(result.journeys).toHaveLength(1)
    expect(result.errors[0]?.message).toContain('duplicate journey name')
  })

  test('formatErrors renders file, line, column and hint', () => {
    const result = parseJourneys('version: 2\n')
    expect(result.errors.length).toBeGreaterThan(0)
    const rendered = formatErrors('journeys.yaml', result.errors)
    expect(rendered).toMatch(/^journeys\.yaml:1:\d+ — /)
    expect(rendered).toContain('hint:')
  })

  test('every error type produces at least one error and no journeys', () => {
    for (const bad of ['version: 2\n', 'journeys: []\n', '{}\n']) {
      const result = parseJourneys(bad)
      expect(result.journeys).toEqual([])
      expect(result.errors.length).toBeGreaterThan(0)
    }
  })
})

test('yaml aliases are resolved, not rejected', () => {
  const source = `version: 1
common: &step
  press: Enter
journeys:
  - name: checkout
    start: /
    steps:
      - *step
`
  const result = parseJourneys(source)
  expect(result.errors).toEqual([])
  expect(result.journeys[0]?.steps[0]).toEqual({ press: 'Enter' })
})

test('a step with two keys is refused with a split hint', () => {
  const source = `version: 1
journeys:
  - name: checkout
    start: /
    steps:
      - { activate: { role: button, name: "Go" }, press: Enter }
`
  const result = parseJourneys(source)
  const error = result.errors[0]
  if (error === undefined) throw new Error('missing error')
  expect(error.message).toContain('exactly one key')
  expect(error.message).toContain('split this into two steps')
})

test('a step whose target is a string is refused with the shape hint', () => {
  const source = `version: 1
journeys:
  - name: checkout
    start: /
    steps:
      - activate: "button"
`
  const result = parseJourneys(source)
  const error = result.errors[0]
  if (error === undefined) throw new Error('missing error')
  expect(error.hint).toContain('activate takes a target: { role: button, name: "Add to basket" }')
})

test('fill without a value hints at the value key', () => {
  const source = `version: 1
journeys:
  - name: checkout
    start: /
    steps:
      - fill: { role: textbox, name: "Card number" }
`
  const result = parseJourneys(source)
  const error = result.errors[0]
  if (error === undefined) throw new Error('missing error')
  expect(error.hint).toContain('fill takes a target plus a value')
})

test('expect_announcement and expect_url payloads are validated with their shapes', () => {
  const announcement = parseJourneys(
    `version: 1
journeys:
  - name: checkout
    start: /
    steps:
      - expect_announcement: { text: "hello" }
`,
  )
  expect(announcement.errors[0]?.hint).toContain(
    'expect_announcement takes { contains: "added to basket" }',
  )

  const url = parseJourneys(
    `version: 1
journeys:
  - name: checkout
    start: /
    steps:
      - expect_url: { pattern: "/x" }
`,
  )
  expect(url.errors[0]?.hint).toContain('expect_url takes { matches: "/checkout/review" }')
})

test('wait_for needs its nested visible shape', () => {
  const source = `version: 1
journeys:
  - name: checkout
    start: /
    steps:
      - wait_for: { role: button, name: "Continue" }
`
  const result = parseJourneys(source)
  const error = result.errors[0]
  if (error === undefined) throw new Error('missing error')
  expect(error.hint).toContain('wait_for takes { visible: { role: button, name: "Continue" } }')
})

test('errors in later journeys point at their own lines', () => {
  const source = `version: 1
journeys:
  - name: one
    start: /
    steps:
      - press: Enter
  - name: two
    start: /
    steps:
      - press: Escape
  - name: two
    start: /basket
    steps:
      - press: Escape
`
  const result = parseJourneys(source)
  expect(result.errors).toHaveLength(1)
  const error = result.errors[0]
  if (error === undefined) throw new Error('missing error')
  expect(error.message).toContain('duplicate journey name')
  expect(error.line).toBeGreaterThan(6)
})
