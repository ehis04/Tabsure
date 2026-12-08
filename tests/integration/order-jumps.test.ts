import { expect, test } from 'vitest'
import {
  detectOrderJumps,
  ORDER_JUMP_THRESHOLD,
} from '../../packages/core/src/layers/walk/order-check.js'
import { tabWalk } from '../../packages/core/src/layers/walk/walk.js'
import { BrowserSession, waitForStable } from '../../packages/core/src/session/index.js'
import { serveStatic } from './helpers/serve-static.js'

/**
 * Focus order jumps (2.4.3), needs-review: a heuristic that reports when
 * the focus path jumps or climbs backwards up the page — never a
 * certainty, never failing CI by default. A legitimate back-to-top with no
 * return must stay unflagged.
 */

const URL = 'http://test.local/page'

test('an order-reversed list produces a climb finding', async () => {
  const session = new BrowserSession()
  const served = await serveStatic('fixtures/pages', 'order-clean.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(`${served.url}/order-reversed.html`)
      await waitForStable(page)
      const walk = await tabWalk(page, { maxTabs: 30 })
      const findings = detectOrderJumps(URL, walk)

      expect(findings.length).toBe(1)
      const finding = findings[0]
      if (finding === undefined) throw new Error('missing finding')
      expect(finding.ruleId).toBe('walk/order')
      expect(finding.wcag).toEqual(['2.4.3'])
      expect(finding.kind).toBe('needs-review')
      expect(finding.severity).toBe('moderate')
      // Runs get climb copy, not jump-and-return copy.
      expect(finding.message).toContain('climbs backwards')
      expect(finding.message).toContain('9 steps')

      // The clean twin is in natural order: no findings.
      await page.goto(`${served.url}/order-clean.html`)
      await waitForStable(page)
      const cleanWalk = await tabWalk(page, { maxTabs: 30 })
      expect(detectOrderJumps(URL, cleanWalk)).toEqual([])
    })
  } finally {
    await session.close()
    served.server.close()
  }
})

test('a back-to-top link as the last stop is never flagged', async () => {
  const session = new BrowserSession()
  const served = await serveStatic('fixtures/pages', 'back-to-top.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(`${served.url}/back-to-top.html`)
      await waitForStable(page)
      const walk = await tabWalk(page, { maxTabs: 30 })
      // One deliberate backwards jump with no return: signal 1 requires a
      // return, and signal 2 requires two or more climbing steps.
      expect(detectOrderJumps(URL, walk)).toEqual([])
    })
  } finally {
    await session.close()
    served.server.close()
  }
})

test('the threshold is exported and documented', () => {
  expect(ORDER_JUMP_THRESHOLD).toBe(800)
})

test('the broken shop reports order jumps as needs-review only', async () => {
  const session = new BrowserSession()
  const shop = await serveStatic('fixtures/shop/dist/broken', 'index.html')
  try {
    await session.withPage(async (page) => {
      await page.goto(`${shop.url}/`)
      await waitForStable(page)
      const walk = await tabWalk(page, { maxTabs: 100 })
      const findings = detectOrderJumps(URL, walk)
      expect(findings.length).toBeGreaterThan(0)
      for (const finding of findings) {
        expect(finding.kind).toBe('needs-review')
        expect(finding.message).toContain('climbs backwards')
      }
    })
  } finally {
    await session.close()
    shop.server.close()
  }
})
