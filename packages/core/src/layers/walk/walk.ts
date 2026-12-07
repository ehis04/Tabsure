import type { Page } from 'playwright'
import { buildLocatorKey } from '../../findings/locator-key.js'
import { buildAxIndex } from './ax-tree.js'

/**
 * The tab walk: press Tab like a keyboard user, recording every focus stop
 * the way assistive technology would describe it — role, accessible name,
 * landmark, position — plus the geometry for the overlay evidence. Stops on
 * a focus cycle or after `maxTabs`. Never uses sleeps: each stop waits on
 * the active element actually changing.
 */

export interface FocusStop {
  order: number
  role: string
  name: string
  landmark: string
  index: number
  locatorKey: string
  /** Evidence only; never part of a stable id. */
  selector: string
  backendNodeId: number
  box: { x: number; y: number; width: number; height: number }
}

export interface WalkResult {
  /** Ordered focus stops, starting at the first focused element. */
  stops: FocusStop[]
  /** How many Tab presses were made. */
  totalTabs: number
  /** True when focus returned to an already-seen element before maxTabs. */
  cycleDetected: boolean
  /** True when focus never left the document body (nothing tabbable). */
  leftDocument: boolean
}

export interface WalkOptions {
  maxTabs?: number
}

const DEFAULT_MAX_TABS = 300

export async function tabWalk(page: Page, options: WalkOptions = {}): Promise<WalkResult> {
  const maxTabs = options.maxTabs ?? DEFAULT_MAX_TABS
  const index = await buildAxIndex(page)
  try {
    // The selector evidence, computed once for every element.
    const selectorByIndex = await page.evaluate(() => {
      const describe = (el: Element): string => {
        if (el.id !== '') return `#${el.id}`
        const chain: string[] = []
        let current: Element | null = el
        while (current !== null && chain.length < 4) {
          const tag = current.tagName.toLowerCase()
          const parent: Element | null = current.parentElement
          if (parent === null) {
            chain.unshift(tag)
          } else {
            const siblings = [...parent.children].filter((c) => c.tagName === current?.tagName)
            const position = siblings.indexOf(current) + 1
            chain.unshift(`${tag}:nth-of-type(${position})`)
          }
          current = parent
        }
        return chain.join(' > ')
      }
      return [...document.querySelectorAll('*')].map((el) => describe(el))
    })

    // One in-page probe per Tab press: the active element's scan index and
    // its box. Everything else joins from the precomputed index.
    const probeScript = `(() => {
      const el = document.activeElement
      if (el === null || el === document.body) {
        return { scanIndex: null, box: { x: 0, y: 0, width: 0, height: 0 }, isBody: true }
      }
      const all = document.querySelectorAll('*')
      let scanIndex = null
      for (let i = 0; i < all.length; i++) {
        if (all[i] === el) { scanIndex = i; break }
      }
      const rect = el.getBoundingClientRect()
      return {
        scanIndex,
        box: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        isBody: false,
      }
    })()`

    const stops: FocusStop[] = []
    const seen = new Map<number, number>()
    let cycleDetected = false
    let leftDocument = false
    let tabs = 0

    // Start from a known place: the body.
    await page.evaluate(() => {
      document.body?.focus()
    })

    while (tabs < maxTabs) {
      tabs++
      await page.keyboard.press('Tab')
      const probe = await page.evaluate<{
        scanIndex: number | null
        box: { x: number; y: number; width: number; height: number }
        isBody: boolean
      }>(probeScript)

      if (probe.isBody || probe.scanIndex === null) {
        // After at least one stop, focus landing back on the body means the
        // tab order wrapped past the last control: a cycle. Before any
        // stop, it means the page has nothing tabbable at all.
        if (stops.length > 0) cycleDetected = true
        else leftDocument = true
        break
      }
      const backendNodeId = index.backendByOrder[probe.scanIndex]
      if (backendNodeId === undefined) continue
      if (seen.has(backendNodeId)) {
        cycleDetected = true
        break
      }
      seen.set(backendNodeId, stops.length)

      const axNode = index.byBackend.get(backendNodeId)
      const named = axNode !== undefined && !axNode.ignored
      const info = {
        role: named ? (axNode?.role?.value ?? 'unknown') : 'unknown',
        name: named ? (axNode?.name?.value ?? '') : '',
        landmark: axNode === undefined ? 'document' : index.landmarkOf(axNode),
        index: named ? index.siblingIndexOf(axNode as NonNullable<typeof axNode>) : stops.length,
        selector: selectorByIndex[probe.scanIndex] ?? '',
      }
      stops.push({
        order: stops.length,
        ...info,
        locatorKey: buildLocatorKey(info),
        backendNodeId,
        box: probe.box,
      })
    }

    return { stops, totalTabs: tabs, cycleDetected, leftDocument }
  } finally {
    await index.detach()
  }
}

/**
 * Evidence: a screenshot with numbered markers over each focus stop. The
 * buffer is returned, never written — writing is the report layer's job.
 */
export async function focusOverlayScreenshot(
  page: Page,
  stops: readonly FocusStop[],
): Promise<Buffer> {
  if (stops.length === 0) {
    return page.screenshot({ type: 'png' })
  }
  await page.evaluate(
    (
      markers: readonly {
        x: number
        y: number
        width: number
        height: number
        order: number
      }[],
    ) => {
      const previous = document.getElementById('tabsure-focus-overlay')
      if (previous !== null) previous.remove()
      const canvas = document.createElement('canvas')
      canvas.id = 'tabsure-focus-overlay'
      canvas.style.position = 'absolute'
      canvas.style.top = '0'
      canvas.style.left = '0'
      canvas.style.pointerEvents = 'none'
      canvas.style.zIndex = '2147483647'
      const doc = document.documentElement
      canvas.width = doc.scrollWidth
      canvas.height = doc.scrollHeight
      canvas.style.width = `${doc.scrollWidth}px`
      canvas.style.height = `${doc.scrollHeight}px`
      const ctx = canvas.getContext('2d')
      if (ctx === null) return
      for (const marker of markers) {
        ctx.strokeStyle = '#1f4fd1'
        ctx.lineWidth = 3
        ctx.strokeRect(marker.x - 2, marker.y - 2, marker.width + 4, marker.height + 4)
        const label = String(marker.order + 1)
        ctx.font = '14px system-ui, sans-serif'
        const textWidth = ctx.measureText(label).width
        ctx.fillStyle = '#b3261e'
        ctx.fillRect(marker.x - 2, marker.y - 20, textWidth + 10, 18)
        ctx.fillStyle = '#ffffff'
        ctx.fillText(label, marker.x + 3, marker.y - 6)
      }
      doc.append(canvas)
    },
    stops.map((stop) => ({ ...stop.box, order: stop.order })),
  )
  try {
    return await page.screenshot({ type: 'png', fullPage: true })
  } finally {
    await page.evaluate(() => {
      document.getElementById('tabsure-focus-overlay')?.remove()
    })
  }
}
