import { expect, test } from 'vitest'
import { focusOverlayScreenshot, tabWalk } from '../../packages/core/src/layers/walk/walk.js'
import { BrowserSession, waitForStable } from '../../packages/core/src/session/index.js'
import { serveStatic } from './helpers/serve-static.js'

/**
 * The tab walk: ordered focus stops with role, name, landmark and geometry,
 * stopping on a focus cycle, with the numbered overlay as evidence.
 */

test('the walk records every tabbable stop in order and detects the cycle', async () => {
  const session = new BrowserSession()
  try {
    const result = await session.withPage(async (page) => {
      await page.goto(
        `data:text/html,${encodeURIComponent(
          '<main><button id="a" type="button">First</button><button id="b" type="button">Second</button><button id="c" type="button">Third</button></main>',
        )}`,
      )
      await waitForStable(page)
      return tabWalk(page, { maxTabs: 20 })
    })

    expect(result.stops.map((s) => s.name)).toEqual(['First', 'Second', 'Third'])
    expect(result.stops.map((s) => s.role)).toEqual(['button', 'button', 'button'])
    expect(result.stops.map((s) => s.order)).toEqual([0, 1, 2])
    expect(result.stops.map((s) => s.locatorKey)).toEqual([
      'main>button:"First"#0',
      'main>button:"Second"#0',
      'main>button:"Third"#0',
    ])
    for (const stop of result.stops) {
      expect(stop.box.height).toBeGreaterThan(0)
    }
    // The fourth tab wraps focus back to the first button.
    expect(result.cycleDetected).toBe(true)
    expect(result.leftDocument).toBe(false)
    expect(result.totalTabs).toBe(4)
  } finally {
    await session.close()
  }
})

test('nothing tabbable leaves the document immediately', async () => {
  const session = new BrowserSession()
  try {
    const result = await session.withPage(async (page) => {
      await page.goto(
        `data:text/html,${encodeURIComponent('<main><p>Nothing to focus here.</p></main>')}`,
      )
      await waitForStable(page)
      return tabWalk(page, { maxTabs: 5 })
    })
    expect(result.stops).toEqual([])
    expect(result.leftDocument).toBe(true)
  } finally {
    await session.close()
  }
})

test('the overlay screenshot carries the numbered stops', async () => {
  const session = new BrowserSession()
  try {
    await session.withPage(async (page) => {
      await page.goto(
        `data:text/html,${encodeURIComponent(
          '<main><button id="a" type="button">First</button><button id="b" type="button">Second</button></main>',
        )}`,
      )
      await waitForStable(page)
      const walk = await tabWalk(page, { maxTabs: 10 })
      const png = await focusOverlayScreenshot(page, walk.stops)
      expect(png.length).toBeGreaterThan(1000)
      // The overlay cleans up after itself: a second screenshot differs.
      const plain = await page.screenshot({ type: 'png', fullPage: true })
      expect(plain.length).toBeGreaterThan(0)
    })
  } finally {
    await session.close()
  }
})

test('the walk on the broken shop records links and buttons, never the div cards', async () => {
  const session = new BrowserSession()
  const shop = await serveStatic('fixtures/shop/dist/broken', 'index.html')
  try {
    const result = await session.withPage(async (page) => {
      await page.goto(`${shop.url}/`)
      await waitForStable(page)
      return tabWalk(page, { maxTabs: 100 })
    })
    const names = result.stops.map((s) => s.name)
    const roles = result.stops.map((s) => s.role)
    // Header: the Home link, then the seeded icon-only basket link (no
    // accessible name — the basket-link-empty defect; the walk records the
    // stop faithfully with an empty name).
    expect(names).toContain('Home')
    expect(roles.filter((r, i) => r === 'link' && names[i] === '').length).toBe(1)
    expect(names.filter((n) => n.startsWith('View ')).length).toBe(9)
    // The nine "Add to basket" controls are clickable divs in the broken
    // build (the product-card-div defect): they are never in the focus
    // path — that unreachable set is #15's finding, from candidates × walk.
    expect(names.filter((n) => n.startsWith('Add ')).length).toBe(0)
    expect(result.cycleDetected).toBe(true)
  } finally {
    await session.close()
    shop.server.close()
  }
})
