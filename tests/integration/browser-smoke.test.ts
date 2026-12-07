import { chromium } from 'playwright'
import { expect, test } from 'vitest'

// Proves the Playwright browser install (`pnpm setup:browsers`) works in this
// environment. Real fixture-app integration tests arrive with the fixture gate
// in M1; this smoke test keeps the CI job honest from day one.
test('chromium launches and loads a page', async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  try {
    await page.goto('data:text/html,<h1>tabsure</h1>')
    expect(await page.textContent('h1')).toBe('tabsure')
  } finally {
    await browser.close()
  }
})
