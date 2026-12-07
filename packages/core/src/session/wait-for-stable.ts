import { errors, type Page } from 'playwright'

export interface StableOptions {
  /** How long the DOM must stay unchanged before the page counts as stable. */
  quietMs?: number
  /**
   * Cap for each phase, so the total wait is bounded by about 2 × capMs.
   * A page that never settles still resolves at the cap, because a fixed
   * bound keeps repeated runs identical where an uncapped wait would hang.
   */
  capMs?: number
}

const DEFAULT_QUIET_MS = 500
const DEFAULT_CAP_MS = 8000

interface QuietArgs {
  quietMs: number
  capMs: number
}

/**
 * Waits until the page is stable: network idle first, then no DOM mutations
 * for `quietMs`. A page that never settles resolves at the cap instead of
 * hanging, and the cap is fixed, so repeated runs behave identically. Never
 * uses a fixed sleep: the wait is condition-based in both phases.
 */
export async function waitForStable(page: Page, options: StableOptions = {}): Promise<void> {
  const quietMs = options.quietMs ?? DEFAULT_QUIET_MS
  const capMs = options.capMs ?? DEFAULT_CAP_MS

  // Phase 1: network idle. Apps that poll never reach it; the cap moves us
  // on. Only timeouts are swallowed: a real error (page closed mid-wait)
  // propagates.
  await page.waitForLoadState('networkidle', { timeout: capMs }).catch((error: unknown) => {
    if (!(error instanceof errors.TimeoutError)) throw error
  })

  // Phase 2: DOM quiet, observed in-page. The observer resets a timer on
  // every mutation and resolves once `quietMs` passes with none, or at the
  // deadline, whichever comes first.
  await page.evaluate(
    ({ quietMs, capMs }: QuietArgs) =>
      new Promise<void>((resolve) => {
        let quietTimer: number | undefined
        const deadline = Date.now() + capMs
        const finish = () => {
          if (quietTimer !== undefined) window.clearTimeout(quietTimer)
          observer.disconnect()
          resolve()
        }
        const capTimer = window.setTimeout(finish, Math.max(0, deadline - Date.now()))
        const observer = new MutationObserver(() => {
          if (quietTimer !== undefined) window.clearTimeout(quietTimer)
          quietTimer = window.setTimeout(finish, quietMs)
        })
        quietTimer = window.setTimeout(() => {
          window.clearTimeout(capTimer)
          finish()
        }, quietMs)
        observer.observe(document.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          characterData: true,
        })
      }),
    { quietMs, capMs },
  )
}
