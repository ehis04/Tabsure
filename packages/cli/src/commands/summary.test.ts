import type { Finding } from '@tabsure/core'
import { describe, expect, test } from 'vitest'
import { formatSummary } from './summary.js'

const finding: Finding = {
  id: 'axe/image-alt/abc',
  ruleId: 'axe/image-alt',
  layer: 'rules',
  wcag: ['1.1.1'],
  kind: 'violation',
  severity: 'serious',
  target: { id: 't', url: 'http://localhost:4173/' },
  element: { role: 'image', name: '', locatorKey: 'main>image:""#0', selector: 'img' },
  message: 'Ensure img elements have an alt attribute.',
  evidence: [],
}

describe('formatSummary', () => {
  test('counts by kind and lists each finding with severity, criteria and locator', () => {
    const output = formatSummary(
      'http://localhost:4173/',
      {
        report: {
          schemaVersion: 1,
          tool: { name: 'tabsure', version: '0.0.0' },
          browser: { name: 'chromium', version: 'x' },
          axe: '4.14.1',
          configHash: 'h',
          startedAt: 'a',
          endedAt: 'b',
          findings: [finding],
          evidenceIndex: [],
        },
        failingCount: 1,
      },
      '/tmp/report.json',
    )

    expect(output).toContain('tabsure check http://localhost:4173/')
    expect(output).toContain('1 violation, 0 needs-review, 0 best-practice')
    expect(output).toContain('axe/image-alt')
    expect(output).toContain('1.1.1')
    expect(output).toContain('main>image:""#0')
    expect(output).toContain('report: /tmp/report.json')
  })

  test('truncates long messages at 72 characters', () => {
    const long = { ...finding, message: `${'x'.repeat(80)}.` }
    const output = formatSummary(
      'http://x/',
      {
        report: {
          schemaVersion: 1,
          tool: { name: 'tabsure', version: '0.0.0' },
          browser: { name: 'chromium', version: 'x' },
          axe: '4.14.1',
          configHash: 'h',
          startedAt: 'a',
          endedAt: 'b',
          findings: [long],
          evidenceIndex: [],
        },
        failingCount: 1,
      },
      '/tmp/r.json',
    )
    const line = output.split('\n').find((l) => l.includes('axe/image-alt')) ?? ''
    expect(line).toContain(`${'x'.repeat(69)}...`)
    expect(line).not.toContain('x'.repeat(70))
  })

  test('prints every criterion for multi-criterion findings', () => {
    const multi = { ...finding, wcag: ['1.1.1', '2.4.7'] }
    const output = formatSummary(
      'http://x/',
      {
        report: {
          schemaVersion: 1,
          tool: { name: 'tabsure', version: '0.0.0' },
          browser: { name: 'chromium', version: 'x' },
          axe: '4.14.1',
          configHash: 'h',
          startedAt: 'a',
          endedAt: 'b',
          findings: [multi],
          evidenceIndex: [],
        },
        failingCount: 1,
      },
      '/tmp/r.json',
    )
    expect(output).toContain('1.1.1 2.4.7')
  })

  test('singularises one violation', () => {
    const output = formatSummary(
      'http://x/',
      {
        report: {
          schemaVersion: 1,
          tool: { name: 'tabsure', version: '0.0.0' },
          browser: { name: 'chromium', version: 'x' },
          axe: '4.14.1',
          configHash: 'h',
          startedAt: 'a',
          endedAt: 'b',
          findings: [finding],
          evidenceIndex: [],
        },
        failingCount: 1,
      },
      '/tmp/r.json',
    )
    expect(output).toContain('1 violation,')
    expect(output).not.toContain('1 violations')
  })
})
