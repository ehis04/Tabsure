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
 * the focus path moves backwards up the page by more than a viewport and
 * returns — never a certainty, never failing CI by default.
 */

const URL = 'http://test.local/page'

test('a reversed visual order produces needs-review jump findings', async () => {
  const session = new BrowserSession()
  try {
    const result = await session.withPage(async (page) => {
      // Two columns: the tab order runs down column one and up column two
      // (CSS order reversed), so focus visibly jumps backwards.
      const links = Array.from({ length: 14 }, (_, i) => `<a href="#l${i}">Link ${i}</a>`)
      await page.goto(
        `data:text/html,${encodeURIComponent(
          `<main style="width: 300px">${links.join('<br>')}</main>` +
            '<style>a { display: block; margin: 90px 0 } main { height: 3000px; overflow: hidden } main a:nth-child(n+8) { transform: translateY(-1400px) }</style>',
        )}`,
      )
      await waitForStable(page)
      return tabWalk(page, { maxTabs: 40 })
    })
    const findings = detectOrderJumps(URL, result)
    expect(findings.length).toBeGreaterThan(0)
    for (const finding of findings) {
      expect(finding.ruleId).toBe('walk/order')
      expect(finding.wcag).toEqual(['2.4.3'])
      expect(finding.kind).toBe('needs-review')
      expect(finding.severity).toBe('moderate')
      expect(finding.message).toContain('jump')
    }
  } finally {
    await session.close()
  }
})

test('a straight page produces no jump findings', async () => {
  const session = new BrowserSession()
  try {
    const result = await session.withPage(async (page) => {
      const links = Array.from({ length: 14 }, (_, i) => `<a href="#l${i}">Link ${i}</a>`)
      await page.goto(
        `data:text/html,${encodeURIComponent(
          `<main style="width: 300px">${links.join('<br>')}</main>` +
            '<style>a { display: block; margin: 90px 0 }</style>',
        )}`,
      )
      await waitForStable(page)
      return tabWalk(page, { maxTabs: 40 })
    })
    expect(detectOrderJumps(URL, result)).toEqual([])
  } finally {
    await session.close()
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
      }
    })
  } finally {
    await session.close()
    shop.server.close()
  }
})
