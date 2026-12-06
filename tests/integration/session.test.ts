import { expect, test } from 'vitest'
import { BrowserSession, waitForStable } from '../../packages/core/src/session/index.js'

/** Real navigation, as the engine does it: init scripts run on goto, not setContent. */
async function gotoHtml(page: import('playwright').Page, html: string): Promise<void> {
  await page.goto(`data:text/html,${encodeURIComponent(html)}`)
}

test('session pins the deterministic settings', async () => {
  const session = new BrowserSession()
  try {
    await session.withPage(async (page) => {
      await gotoHtml(page, '<main><p>tabsure</p></main>')

      const timezone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)
      expect(timezone).toBe('Europe/Dublin')

      const language = await page.evaluate(() => navigator.language)
      expect(language).toBe('en-GB')

      const reducedMotion = await page.evaluate(
        () => matchMedia('(prefers-reduced-motion: reduce)').matches,
      )
      expect(reducedMotion).toBe(true)

      const size = await page.evaluate(() => [window.innerWidth, window.innerHeight])
      expect(size).toEqual([1280, 800])
    })
  } finally {
    await session.close()
  }
})

test('animations-off stylesheet disables transitions', async () => {
  const session = new BrowserSession()
  try {
    await session.withPage(async (page) => {
      await gotoHtml(
        page,
        '<style>#x { transition: background-color 2s; }</style><div id="x">x</div>',
      )

      const transitionProperty = await page.evaluate(() => {
        const el = document.getElementById('x')
        if (el === null) throw new Error('fixture element missing')
        return getComputedStyle(el).transitionProperty
      })
      expect(transitionProperty).toBe('none')
    })
  } finally {
    await session.close()
  }
})

test('waitForStable waits for a mutating page to go quiet', async () => {
  const session = new BrowserSession()
  try {
    await session.withPage(async (page) => {
      // Mutations at 50/150/250 ms with gaps of 100 ms, shorter than the
      // 200 ms quiet window, so stability can only happen after the last one.
      // An implementation that returns early sees fewer than three mutations.
      await gotoHtml(
        page,
        '<div id="log"></div><script>' +
          'window.__mutations = 0;' +
          'const add = () => {' +
          '  window.__mutations++;' +
          '  const span = document.createElement("span");' +
          '  span.textContent = String(window.__mutations);' +
          '  document.getElementById("log").append(span);' +
          '};' +
          '[50, 150, 250].forEach((ms) => setTimeout(add, ms));' +
          '</script>',
      )

      await waitForStable(page, { quietMs: 200, capMs: 5000 })

      const mutations = await page.evaluate<number>(
        () => (window as { __mutations?: number }).__mutations ?? -1,
      )
      expect(mutations).toBe(3)
    })
  } finally {
    await session.close()
  }
})

test('waitForStable resolves at the cap on a page that never settles', async () => {
  const session = new BrowserSession()
  try {
    await session.withPage(async (page) => {
      await gotoHtml(
        page,
        '<script>' +
          'window.__mutations = 0;' +
          'setInterval(() => { window.__mutations++; document.body.append(document.createTextNode("x")); }, 50);' +
          '</script>',
      )

      const start = Date.now()
      await waitForStable(page, { quietMs: 200, capMs: 700 })
      const elapsed = Date.now() - start

      // The cap fires at capMs; allow a little slack for evaluate overhead.
      expect(elapsed).toBeGreaterThanOrEqual(600)
    })
  } finally {
    await session.close()
  }
})
