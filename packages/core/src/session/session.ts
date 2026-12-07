import { type Browser, type BrowserContext, chromium, type Page } from 'playwright'
import {
  DETERMINISTIC_SETTINGS,
  initScript,
  type SessionSettings,
  toContextOptions,
} from './settings.js'

export interface SessionOptions {
  /** Determinism overrides. Only the reduced-motion check should ever pass any. */
  settings?: Partial<SessionSettings> | undefined
  /**
   * Inject the animations-off stylesheet. Default true; the reduced-motion
   * check (2.3.3) opens its own session with this off.
   */
  animationsOff?: boolean | undefined
  /** Chromium launch arguments. Defaults are deterministic enough to stay empty. */
  launchArgs?: string[] | undefined
}

/**
 * Owns the browser process and hands out isolated, deterministic page
 * contexts. Each target (page or journey) runs in a fresh context so runs
 * never share cookies, storage or focus state.
 */
export class BrowserSession {
  private browser: Browser | null = null
  private readonly settings: SessionSettings
  private readonly animationsOff: boolean
  private readonly launchArgs: string[]

  constructor(options: SessionOptions = {}) {
    this.settings = { ...DETERMINISTIC_SETTINGS, ...options.settings }
    this.animationsOff = options.animationsOff ?? true
    this.launchArgs = options.launchArgs ?? []
  }

  private async launch(): Promise<Browser> {
    if (this.browser === null) {
      this.browser = await chromium.launch({ args: this.launchArgs })
    }
    return this.browser
  }

  /**
   * Opens a fresh deterministic context and page, runs `fn`, then closes the
   * context whatever `fn` does. The try boundary starts right after
   * `newContext`, so a failure in `addInitScript` or `newPage` cannot leak the
   * context. The browser process stays for reuse and is closed by `close()`.
   */
  async withPage<T>(fn: (page: Page) => Promise<T>): Promise<T> {
    const browser = await this.launch()
    const context: BrowserContext = await browser.newContext(toContextOptions(this.settings))
    try {
      const script = initScript(this.animationsOff)
      if (script !== null) {
        await context.addInitScript(script)
      }
      const page = await context.newPage()
      return await fn(page)
    } finally {
      await context.close()
    }
  }

  async close(): Promise<void> {
    if (this.browser !== null) {
      const browser = this.browser
      this.browser = null
      await browser.close()
    }
  }
}
