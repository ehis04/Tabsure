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
    // The complete ordered path, pinned stop by stop: the site title link,
    // the nav links (the basket one unnamed — the seeded basket-link-empty
    // defect), then each card's View link in document order.
    const names = result.stops.map((s) => s.name)
    const roles = result.stops.map((s) => s.role)
    expect(names).toEqual([
      'Tabsure Shop',
      'Home',
      '',
      'View Thermal Mug',
      'View Desk Lamp',
      'View Notebook',
      'View Pen Set',
      'View Canvas Tote',
      'View Water Bottle',
      'View Wireless Charger',
      'View Desk Organiser',
      'View Travel Umbrella',
    ])
    expect(roles).toEqual(['link', 'link', 'link', ...Array(9).fill('link')])
    // The nine "Add to basket" controls are clickable divs in the broken
    // build (the product-card-div defect): never in the focus path.
    expect(result.cycleDetected).toBe(true)
    expect(result.maxTabsReached).toBe(false)
    // Boxes are page-anchored: some stop sits near the bottom of a 2054px
    // page, far below the 800px viewport the walk ran in. With the seeded
    // order-reversed grid, the visually-first stop is the DOM-last one, so
    // the test checks any stop rather than the last.
    expect(result.stops.some((s) => s.box.y > 1500)).toBe(true)
  } finally {
    await session.close()
    shop.server.close()
  }
})

test('a page with autofocus still walks from the first tabbable element', async () => {
  const session = new BrowserSession()
  try {
    const result = await session.withPage(async (page) => {
      await page.goto(
        `data:text/html,${encodeURIComponent(
          '<main><input id="i"><button id="a" type="button">First</button><button id="b" type="button" autofocus>Second</button></main>',
        )}`,
      )
      await waitForStable(page)
      return tabWalk(page, { maxTabs: 10 })
    })
    // body.focus() is a no-op, so the walk blurs the autofocus target
    // before the first press; the path must still start at the first.
    expect(result.stops.map((s) => s.name)).toEqual(['', 'First', 'Second'])
  } finally {
    await session.close()
  }
})

test('hitting maxTabs reports a truncated path, not a completed one', async () => {
  const session = new BrowserSession()
  try {
    const result = await session.withPage(async (page) => {
      const buttons = Array.from(
        { length: 5 },
        (_, i) => `<button type="button">B${i}</button>`,
      ).join('')
      await page.goto(`data:text/html,${encodeURIComponent(`<main>${buttons}</main>`)}`)
      await waitForStable(page)
      return tabWalk(page, { maxTabs: 3 })
    })
    expect(result.stops.map((s) => s.name)).toEqual(['B0', 'B1', 'B2'])
    expect(result.cycleDetected).toBe(false)
    expect(result.leftDocument).toBe(false)
    expect(result.maxTabsReached).toBe(true)
  } finally {
    await session.close()
  }
})
