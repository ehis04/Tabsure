import { expect, test } from 'vitest'
import { detectTrap, detectUnreachable } from '../../packages/core/src/layers/walk/checks.js'
import { discoverCandidates, tabWalk } from '../../packages/core/src/layers/walk/index.js'
import { BrowserSession, waitForStable } from '../../packages/core/src/session/index.js'
import { serveStatic } from './helpers/serve-static.js'

/**
 * The walk checks: unreachable controls (operable elements the keyboard
 * never reaches) and focus traps (cycles that hold focus through Escape
 * and Shift+Tab).
 */

const URL = 'http://test.local/page'

test('a clickable div is unreachable; a modal dialog cycle is not a trap', async () => {
  const session = new BrowserSession()
  const served = await serveStatic('fixtures/pages', 'clickable-div-clean.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(`${served.url}/clickable-div.html`)
      await waitForStable(page)
      const candidates = await discoverCandidates(page)
      const walk = await tabWalk(page, { maxTabs: 20 })
      const findings = detectUnreachable(URL, candidates, walk)

      expect(findings.map((f) => f.ruleId)).toEqual(['walk/unreachable'])
      const finding = findings[0]
      if (finding === undefined) throw new Error('missing finding')
      expect(finding.wcag).toEqual(['2.1.1'])
      expect(finding.severity).toBe('serious')
      expect(finding.kind).toBe('violation')
      expect(finding.layer).toBe('walk')
      expect(finding.message).toContain('cannot reach')
      // The clean twin produces no findings.
      await page.goto(`${served.url}/clickable-div-clean.html`)
      await waitForStable(page)
      const cleanCandidates = await discoverCandidates(page)
      const cleanWalk = await tabWalk(page, { maxTabs: 20 })
      expect(detectUnreachable(URL, cleanCandidates, cleanWalk)).toEqual([])
    })
  } finally {
    await session.close()
    served.server.close()
  }
})

test('a legitimate modal dialog is never a trap and never orphans the page', async () => {
  const session = new BrowserSession()
  const served = await serveStatic('fixtures/pages', 'native-button.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(`${served.url}/modal-dialog.html`)
      await waitForStable(page)
      const candidates = await discoverCandidates(page)
      const walk = await tabWalk(page, { maxTabs: 30 })
      // Focus is caged inside the dialog by design: the mid-path cycle is
      // inside a dialog landmark, so it is not probed and not a trap.
      expect(detectTrap(URL, walk)).toEqual([])
      // The dialog cycle ends the walk early: the link after it is a
      // consequence, not an unreachable finding of its own.
      const findings = detectUnreachable(URL, candidates, walk)
      expect(findings.some((f) => f.element.selector.includes('after'))).toBe(false)
      // The dialog buttons were visited, so nothing inside is reported.
      expect(
        findings.some((f) => f.element.selector === '#p1' || f.element.selector === '#p2'),
      ).toBe(false)
    })
  } finally {
    await session.close()
    served.server.close()
  }
})

test('composites with arrow keys produce no false unreachable findings', async () => {
  const session = new BrowserSession()
  const served = await serveStatic('fixtures/pages', 'native-button.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(`${served.url}/composite-controls.html`)
      await waitForStable(page)
      const candidates = await discoverCandidates(page)
      const walk = await tabWalk(page, { maxTabs: 30 })
      const findings = detectUnreachable(URL, candidates, walk)
      // The unchecked radios and the unselected tabs are arrow-key
      // reachable inside composites the walk entered; the tablist container
      // is never a Tab target. Nothing on this page is unreachable.
      expect(findings).toEqual([])
      expect(detectTrap(URL, walk)).toEqual([])
    })
  } finally {
    await session.close()
    served.server.close()
  }
})

test('a date picker that captures Tab and Escape is a trap', async () => {
  const session = new BrowserSession()
  const served = await serveStatic('fixtures/pages', 'date-picker-clean.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(`${served.url}/date-picker-trap.html`)
      await waitForStable(page)
      // The walk starts from a clean focus state and finds the trap itself:
      // it enters the picker, cycles, and revisits mid-path.
      const walk = await tabWalk(page, { maxTabs: 20 })
      const findings = detectTrap(URL, walk)

      expect(findings.map((f) => f.ruleId)).toEqual(['walk/trap'])
      const finding = findings[0]
      if (finding === undefined) throw new Error('missing finding')
      expect(finding.wcag).toEqual(['2.1.2'])
      expect(finding.severity).toBe('serious')
      expect(finding.message).toContain('cannot leave')

      // The clean twin flows through: no trap finding.
      await page.goto(`${served.url}/date-picker-clean.html`)
      await waitForStable(page)
      const cleanWalk = await tabWalk(page, { maxTabs: 20 })
      expect(detectTrap(URL, cleanWalk)).toEqual([])
    })
  } finally {
    await session.close()
    served.server.close()
  }
})

test('the broken shop reports the nine div cards as unreachable', async () => {
  const session = new BrowserSession()
  const shop = await serveStatic('fixtures/shop/dist/broken', 'index.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(`${shop.url}/`)
      await waitForStable(page)
      const candidates = await discoverCandidates(page)
      const walk = await tabWalk(page, { maxTabs: 100 })
      const findings = detectUnreachable(URL, candidates, walk)

      const unreachable = findings.filter((f) => f.ruleId === 'walk/unreachable')
      expect(unreachable.length).toBe(9)
      // Deterministic ids across runs.
      const again = await session.withPage(async (secondPage) => {
        await secondPage.goto(`${shop.url}/`)
        await waitForStable(secondPage)
        return detectUnreachable(
          URL,
          await discoverCandidates(secondPage),
          await tabWalk(secondPage, { maxTabs: 100 }),
        )
      })
      expect(again.map((f) => f.id)).toEqual(unreachable.map((f) => f.id))
      // The React root container is never reported (delegated).
      expect(unreachable.some((f) => f.element.selector === '#root')).toBe(false)
    })
  } finally {
    await session.close()
    shop.server.close()
  }
})
