import { expect, test } from 'vitest'
import {
  detectFocusNotVisible,
  detectObscured,
} from '../../packages/core/src/layers/walk/focus-checks.js'
import { tabWalk } from '../../packages/core/src/layers/walk/walk.js'
import { BrowserSession, waitForStable } from '../../packages/core/src/session/index.js'
import { serveStatic } from './helpers/serve-static.js'

/**
 * Focus visibility (2.4.7) and obscuring (2.4.11): the walk records each
 * stop's computed focus styles and whether anything covers it; the checks
 * confirm suspects with a screenshot pair.
 */

const URL = 'http://test.local/page'

test('links with outline none are reported as invisible focus', async () => {
  const session = new BrowserSession()
  const served = await serveStatic('fixtures/pages', 'outline-clean.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(`${served.url}/outline-none.html`)
      await waitForStable(page)
      const walk = await tabWalk(page, { maxTabs: 10 })
      const findings = await detectFocusNotVisible(URL, page, walk)

      const names = findings.map((f) => f.element.name).sort()
      // The quiet checkbox joins the quiet links: non-text controls with
      // outline none draw nothing at all.
      expect(names).toEqual(['Quiet checkbox', 'Quiet link one', 'Quiet link two'])
      for (const finding of findings) {
        expect(finding.ruleId).toBe('walk/focus-not-visible')
        expect(finding.wcag).toEqual(['2.4.7'])
        expect(finding.severity).toBe('serious')
        expect(finding.kind).toBe('violation')
      }

      // The clean twin: every link draws a focus-visible outline.
      await page.goto(`${served.url}/outline-clean.html`)
      await waitForStable(page)
      const cleanWalk = await tabWalk(page, { maxTabs: 10 })
      expect(await detectFocusNotVisible(URL, page, cleanWalk)).toEqual([])
    })
  } finally {
    await session.close()
    served.server.close()
  }
})

test('a sticky bar that covers focused links is reported as obscured', async () => {
  const session = new BrowserSession()
  const served = await serveStatic('fixtures/pages', 'sticky-header-clean.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(`${served.url}/sticky-header.html`)
      await waitForStable(page)
      const walk = await tabWalk(page, { maxTabs: 60 })
      const findings = detectObscured(URL, walk)

      expect(findings.length).toBeGreaterThan(0)
      for (const finding of findings) {
        expect(finding.element.name).toMatch(/^Row /)
      }
      const finding = findings[0]
      if (finding === undefined) throw new Error('missing finding')
      expect(finding.ruleId).toBe('walk/focus-obscured')
      expect(finding.wcag).toEqual(['2.4.11'])
      expect(finding.severity).toBe('serious')

      // The clean twin's bar is static content: it scrolls away with the
      // page and never overlays a row.
      await page.goto(`${served.url}/sticky-header-clean.html`)
      await waitForStable(page)
      const cleanWalk = await tabWalk(page, { maxTabs: 60 })
      expect(detectObscured(URL, cleanWalk)).toEqual([])
    })
  } finally {
    await session.close()
    served.server.close()
  }
})

test('the broken shop reports invisible link focus and the sticky header', async () => {
  const session = new BrowserSession()
  const shop = await serveStatic('fixtures/shop/dist/broken', 'index.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(`${shop.url}/`)
      await waitForStable(page)
      const walk = await tabWalk(page, { maxTabs: 100 })

      const invisible = await detectFocusNotVisible(URL, page, walk)
      const invisibleLinks = invisible.filter((f) => f.element.name.startsWith('View '))
      // The seeded product-link-outline-none defect hides focus on all
      // nine product links.
      expect(invisibleLinks.length).toBe(9)
      expect(invisible.some((f) => f.element.name === 'Tabsure Shop')).toBe(false)

      const obscured = detectObscured(URL, walk)
      // The seeded sticky header covers focused links after the page
      // scrolls far enough.
      expect(obscured.length).toBeGreaterThan(0)
      for (const finding of obscured) {
        expect(finding.ruleId).toBe('walk/focus-obscured')
      }
    })
  } finally {
    await session.close()
    shop.server.close()
  }
})

test('an empty text field with outline none is not flagged: the caret is the indicator', async () => {
  const session = new BrowserSession()
  const served = await serveStatic('fixtures/pages', 'native-button.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(
        `data:text/html,${encodeURIComponent(
          '<main><label>Name <input type="text" style="outline: none"></label>' +
            '<label>Notes <input type="text" readonly value="fixed" style="outline: none"></label></main>',
        )}`,
      )
      await waitForStable(page)
      const walk = await tabWalk(page, { maxTabs: 10 })
      const findings = await detectFocusNotVisible(URL, page, walk)
      const names = findings.map((f) => f.element.name).sort()
      // Text fields carry the caret — editable or read-only, Chromium
      // paints one — so neither is ever flagged by this check. Screenshot
      // pairs never see the caret and must not contradict that policy.
      expect(names).toEqual([])
    })
  } finally {
    await session.close()
    served.server.close()
  }
})

test('a zero-size focusable is never reported as obscured', async () => {
  const session = new BrowserSession()
  try {
    await session.withPage(async (page) => {
      await page.goto(
        `data:text/html,${encodeURIComponent(
          '<main><button type="button" style="width: 0; height: 0">Zero</button></main>',
        )}`,
      )
      await waitForStable(page)
      const walk = await tabWalk(page, { maxTabs: 10 })
      expect(detectObscured(URL, walk)).toEqual([])
    })
  } finally {
    await session.close()
  }
})
