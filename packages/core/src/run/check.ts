import { errors } from 'playwright'
import { sortFindings } from '../findings/id.js'
import { configHash, type RunReport, runReportSchemaV1 } from '../findings/report.js'
import { runRulesLayer } from '../layers/rules/index.js'
import {
  detectFocusNotVisible,
  detectObscured,
  detectOrderJumps,
  detectTrap,
  detectUnreachable,
  discoverCandidates,
  tabWalk,
} from '../layers/walk/index.js'
import { BrowserSession, type SessionSettings, waitForStable } from '../session/index.js'

/** Thrown when the target app cannot be reached (navigation-level failure). */
export class AppUnreachableError extends Error {
  constructor(url: string, cause: unknown) {
    super(`the app could not be reached at ${url}: ${String(cause)}`)
    this.name = 'AppUnreachableError'
  }
}

/** Thrown when the target is not a usable http(s) URL. */
export class InvalidTargetError extends Error {
  constructor(url: string) {
    super(`not a valid http(s) URL: ${url}`)
    this.name = 'InvalidTargetError'
  }
}

export interface CheckPageOptions {
  /**
   * The product version for the report, e.g. "0.1.0". The CLI passes its own
   * version; core does not guess it from a package file, whose location
   * differs between source and bundled layouts.
   */
  toolVersion: string
  /** Determinism overrides; the walk and state layers pass their own later. */
  settings?: Partial<SessionSettings> | undefined
}

export interface CheckResult {
  report: RunReport
  /** Findings that fail the run: violations. needs-review never fails. */
  failingCount: number
}

/**
 * Runs the implemented check layers on one page and assembles a v1 report.
 * Layers join as they land: rules today, the keyboard walk in M2, state in M3.
 */
export async function checkPage(url: string, options: CheckPageOptions): Promise<CheckResult> {
  const parsed = parseTarget(url)
  const session = new BrowserSession({ settings: options.settings })
  try {
    const startedAt = new Date().toISOString()
    let report: RunReport
    try {
      report = await session.withPage(async (page) => {
        await page.goto(parsed.toString(), { timeout: 30_000 })
        await waitForStable(page)
        const url = parsed.toString()
        const rules = await runRulesLayer(page, url)
        // Layer 2: the keyboard walk and its checks.
        const candidates = await discoverCandidates(page)
        const walk = await tabWalk(page)
        const walkFindings = [
          ...detectUnreachable(url, candidates, walk),
          ...detectTrap(url, walk),
          ...detectObscured(url, walk),
          ...detectOrderJumps(url, walk),
          ...(await detectFocusNotVisible(url, page, walk)),
        ]
        const findings = sortFindings([...rules.findings, ...walkFindings])
        return {
          schemaVersion: 1,
          tool: { name: 'tabsure', version: options.toolVersion },
          browser: { name: 'chromium', version: page.context().browser()?.version() ?? 'unknown' },
          axe: rules.axeVersion,
          configHash: configHash({ url, layers: ['rules', 'walk'] }),
          startedAt,
          endedAt: new Date().toISOString(),
          findings,
          evidenceIndex: [],
        }
      })
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.includes('net::ERR') || error instanceof errors.TimeoutError)
      ) {
        throw new AppUnreachableError(parsed.toString(), error.message)
      }
      throw error
    }
    const validated = runReportSchemaV1.parse(report)
    return {
      report: validated,
      failingCount: validated.findings.filter((f) => f.kind === 'violation').length,
    }
  } finally {
    await session.close()
  }
}

/** http(s) only; anything else is a config error (exit 2), not a crash. */
export function parseTarget(url: string): URL {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new InvalidTargetError(url)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new InvalidTargetError(url)
  }
  return parsed
}
