import type { Page } from 'playwright'

export interface StableOptions {
  /** How long the DOM must stay unchanged before the page counts as stable. */
  quietMs?: number
  /** Hard cap. A page that never settles still resolves at the cap, so runs stay deterministic. */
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
 * for `quietMs`. Capped at `capMs` — a page that polls forever still resolves,
 * because a fixed cap keeps repeated runs identical where an uncapped wait
 * would hang or vary. Never uses a fixed sleep: the wait is condition-based on
 * both phases.
 */
export async function waitForStable(page: Page, options: StableOptions = {}): Promise<void> {
  const quietMs = options.quietMs ?? DEFAULT_QUIET_MS
  const capMs = options.capMs ?? DEFAULT_CAP_MS

  // Phase 1: network idle. Apps that poll never reach it; the cap moves us on.
  await page.waitForLoadState('networkidle', { timeout: capMs }).catch(() => undefined)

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
