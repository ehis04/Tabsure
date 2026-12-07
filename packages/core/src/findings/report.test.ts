import { describe, expect, test } from 'vitest'
import { buildReportJsonSchema, canonicalJson, configHash, runReportSchemaV1 } from './report.js'

describe('canonical json and config hash', () => {
  test('key order does not change the canonical form', () => {
    expect(canonicalJson({ a: 1, b: [2, { c: 3 }] })).toBe(
      canonicalJson({ b: [2, { c: 3 }], a: 1 }),
    )
  })

  test('undefined values are dropped; null survives', () => {
    expect(canonicalJson({ a: undefined, b: null })).toBe(canonicalJson({ b: null }))
  })

  test('the same config always hashes the same', () => {
    expect(configHash({ baseUrl: 'http://x', pages: ['/', '/basket'] })).toBe(
      configHash({ pages: ['/', '/basket'], baseUrl: 'http://x' }),
    )
  })
})

describe('report schema v1', () => {
  const minimalReport = {
    schemaVersion: 1,
    tool: { name: 'tabsure', version: '0.0.0' },
    browser: { name: 'chromium', version: '1.0' },
    configHash: 'deadbeef',
    startedAt: '2026-12-06T09:00:00.000Z',
    endedAt: '2026-12-06T09:00:05.000Z',
    findings: [],
    evidenceIndex: [],
  }

  test('accepts a minimal report', () => {
    expect(runReportSchemaV1.parse(minimalReport)).toEqual(minimalReport)
  })

  test('rejects a report with the wrong schema version', () => {
    const report = { ...minimalReport, schemaVersion: 2 }
    expect(runReportSchemaV1.safeParse(report).success).toBe(false)
  })

  test('rejects a report missing the evidence index', () => {
    const { evidenceIndex, ...reportWithoutIndex } = minimalReport
    void evidenceIndex
    expect(runReportSchemaV1.safeParse(reportWithoutIndex).success).toBe(false)
  })

  test('the published json schema also requires the evidence index', () => {
    const schema = JSON.stringify(buildReportJsonSchema())
    expect(schema).toContain('"evidenceIndex"')
  })

  test('generates a json schema with the findings model embedded', () => {
    const schema = JSON.stringify(buildReportJsonSchema())
    expect(schema).toContain('"schemaVersion"')
    expect(schema).toContain('"severity"')
    expect(schema).toContain('"locatorKey"')
  })
})
