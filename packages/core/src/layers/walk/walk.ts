import type { Page } from 'playwright'
import { buildLocatorKey } from '../../findings/locator-key.js'
import { buildAxIndex, type CompositeAncestor } from './ax-tree.js'
import { describeAllElements } from './selector.js'

/**
 * The tab walk: press Tab like a keyboard user, recording every focus stop
 * the way assistive technology would describe it — role, accessible name,
 * landmark, position — plus page-anchored geometry for the overlay
 * evidence. Stops on a focus cycle or after `maxTabs`. Boxes are captured
 * page-anchored (viewport rect + scroll) so evidence matches fullPage
 * screenshots whatever the scroll position was during the walk.
 */

export interface FocusStop {
  /** True when the focused element is an editable text field: the text
   * caret is a visible focus indicator for it (2.4.7 understanding). */
  caretBearing: boolean
  order: number
  role: string
  name: string
  landmark: string
  index: number
  locatorKey: string
  /** Evidence only; never part of a stable id. */
  selector: string
  backendNodeId: number
  /** Document-order position; used to reason about what a trap cut off. */
  scanIndex: number
  /** Nearest composite ancestor, for arrow-key reachability reasoning. */
  composite: CompositeAncestor | null
  /** True when every point of the focused box is covered by other content. */
  obscured: boolean
  /** Computed styles at focus time; compared unfocused after the walk. */
  focusStyles: FocusStyles
  box: { x: number; y: number; width: number; height: number }
}

/** The properties that commonly draw focus indicators. */
export interface FocusStyles {
  outlineStyle: string
  outlineWidth: string
  boxShadow: string
  backgroundColor: string
  borderColor: string
}

export interface Revisit {
  /** The element focus returned to. */
  backendNodeId: number
  /** The order of its first appearance in the path. */
  order: number
}

export interface TrapProbe {
  /** The stops focus cycles within (a suffix of the path). */
  window: readonly FocusStop[]
  /** Escape from inside the cycle left focus in the window. */
  escapeStays: boolean
  /** Shift+Tab from inside the cycle left focus in the window. */
  shiftTabStays: boolean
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
  /** True when the walk hit maxTabs without a cycle: the path is truncated. */
  maxTabsReached: boolean
  /** The element focus returned to, when the cycle was a revisit. */
  revisited: Revisit | null
  /** Behavioural probe data when the revisit was mid-path (a possible trap). */
  trap: TrapProbe | null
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
    const selectorByIndex = await describeAllElements(page)

    // One in-page probe per Tab press: the active element's scan index and
    // its box. Everything else joins from the precomputed index.
    const probeScript = `(() => {
      const el = document.activeElement
      if (el === null || el === document.body) {
        return {
          scanIndex: null,
          box: { x: 0, y: 0, width: 0, height: 0 },
          isBody: true,
          obscured: false,
          focusStyles: null,
        }
      }
      const all = document.querySelectorAll('*')
      let scanIndex = null
      for (let i = 0; i < all.length; i++) {
        if (all[i] === el) { scanIndex = i; break }
      }
      // Page-anchored box: fullPage screenshots and the overlay canvas cover
      // the whole document, so viewport-relative rects must shift by the
      // current scroll or markers land at the capture-time scroll position.
      const rect = el.getBoundingClientRect()
      // Focus-obscured (2.4.11): fully covered = no grid point where the
      // focused element (or a descendant) is the top element.
      const inset = 2
      const xs = rect.width > 2 * inset
        ? [rect.x + inset, rect.x + rect.width / 2, rect.right - inset]
        : [rect.x + rect.width / 2]
      const ys = rect.height > 2 * inset
        ? [rect.y + inset, rect.y + rect.height / 2, rect.bottom - inset]
        : [rect.y + rect.height / 2]
      let visiblePoint = false
      for (const x of xs) {
        for (const y of ys) {
          const top = document.elementsFromPoint(x, y)[0]
          if (top === el || (top !== undefined && el.contains(top))) {
            visiblePoint = true
            break
          }
        }
        if (visiblePoint) break
      }
      const styles = el instanceof HTMLElement ? getComputedStyle(el) : null
      // Text-entry controls show a caret when focused, which counts as a
      // visible focus indicator. Chromium paints the caret for read-only
      // text fields too; only disabled and non-text types are excluded.
      const caretBearing =
        el instanceof HTMLInputElement
          ? !el.disabled && !['checkbox', 'radio', 'button', 'submit', 'reset', 'image', 'file', 'hidden'].includes(el.type)
          : el instanceof HTMLTextAreaElement
            ? !el.disabled
            : el.getAttribute('role') === 'textbox' || el.getAttribute('contenteditable') === 'true'
      return {
        scanIndex,
        box: {
          x: rect.x + window.scrollX,
          y: rect.y + window.scrollY,
          width: rect.width,
          height: rect.height,
        },
        isBody: false,
        caretBearing,
        // A zero-size box has no points to cover; reporting it as obscured
        // would misattribute 2.4.11 to an artefact of geometry.
        obscured: rect.width > 0 && rect.height > 0 && !visiblePoint,
        focusStyles: styles === null ? null : {
          outlineStyle: styles.outlineStyle,
          outlineWidth: styles.outlineWidth,
          boxShadow: styles.boxShadow,
          backgroundColor: styles.backgroundColor,
          borderColor: styles.borderColor,
        },
      }
    })()`

    const stops: FocusStop[] = []
    const seen = new Map<number, number>()
    let cycleDetected = false
    let leftDocument = false
    let maxTabsReached = false
    let revisited: Revisit | null = null
    let trap: TrapProbe | null = null
    let tabs = 0

    /**
     * Presses a key from inside a focus cycle and reports whether focus
     * stays within the cycle's elements. Confirms traps behaviourally: a
     * real trap holds focus through Escape and Shift+Tab.
     */
    const probeStaysIn = async (
      windowIds: ReadonlySet<number>,
      key: 'Escape' | 'Shift+Tab',
    ): Promise<boolean> => {
      await page.keyboard.press(key)
      const scanIndex = await page.evaluate(() => {
        const el = document.activeElement
        if (el === null) return null
        const all = document.querySelectorAll('*')
        for (let i = 0; i < all.length; i++) {
          if (all[i] === el) return i
        }
        return null
      })
      if (scanIndex === null) return false
      const backendNodeId = index.backendByOrder[scanIndex]
      return backendNodeId !== undefined && windowIds.has(backendNodeId)
    }

    // Start from a known place. Focusing the body is a no-op (it is not
    // focusable), so blur whatever holds focus instead — autofocus pages
    // and re-walks must begin at the first tabbable element too. The
    // first Tab after a blur is consumed re-entering the document focus
    // scope (focus lands on the body again), so it is discarded below.
    const blurred = await page.evaluate(() => {
      const active = document.activeElement
      if (active instanceof HTMLElement && active !== document.body) {
        active.blur()
        return true
      }
      return false
    })

    while (tabs < maxTabs) {
      tabs++
      await page.keyboard.press('Tab')
      const probe = await page.evaluate<{
        scanIndex: number | null
        box: { x: number; y: number; width: number; height: number }
        isBody: boolean
        obscured: boolean
        caretBearing: boolean
        focusStyles: FocusStyles | null
      }>(probeScript)

      if (probe.isBody || probe.scanIndex === null) {
        if (blurred && tabs === 1) {
          // The scope re-entry press: focus is back on the body, the walk
          // has not started yet. Do not treat it as leaving the document.
          continue
        }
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
        const order = seen.get(backendNodeId) ?? 0
        revisited = { backendNodeId, order }
        if (order > 0) {
          // A mid-path revisit may be a focus trap. Modal dialogs are
          // allowed to contain focus, so a cycle inside one is not probed.
          // (An order-0 revisit is treated as the page's natural wrap: a
          // page whose entire tabbability is one trapping widget is a
          // documented limitation — there is nothing else to compare the
          // cycle against.)
          const window = stops.slice(order)
          const windowIds = new Set(window.map((stop) => stop.backendNodeId))
          if (
            !window.some((stop) => stop.landmark === 'dialog' || stop.landmark === 'alertdialog')
          ) {
            trap = {
              window,
              escapeStays: await probeStaysIn(windowIds, 'Escape'),
              shiftTabStays: await probeStaysIn(windowIds, 'Shift+Tab'),
            }
          }
        }
        break
      }
      seen.set(backendNodeId, stops.length)

      const axNode = index.byBackend.get(backendNodeId)
      const named = axNode !== undefined && !axNode.ignored
      const info = {
        role: named ? (axNode?.role?.value ?? 'unknown') : 'unknown',
        name: named ? (axNode?.name?.value ?? '') : '',
        landmark: axNode === undefined ? 'document' : index.landmarkOf(axNode),
        // -1: outside the named AX enumeration; unified with candidates'
        // fallback below, so both layers mint the same locatorKey.
        index: named ? index.siblingIndexOf(axNode as NonNullable<typeof axNode>) : -1,
        selector: selectorByIndex[probe.scanIndex] ?? '',
      }
      stops.push({
        order: stops.length,
        ...info,
        // Assigned once the unnamed-fallback pass below has run, so walk
        // stops and candidates mint identical keys.
        locatorKey: '',
        backendNodeId,
        scanIndex: probe.scanIndex,
        composite: axNode === undefined ? null : index.compositeAncestorOf(axNode),
        obscured: probe.obscured,
        caretBearing: probe.caretBearing,
        focusStyles: probe.focusStyles ?? {
          outlineStyle: 'none',
          outlineWidth: '0px',
          boxShadow: 'none',
          backgroundColor: 'rgba(0, 0, 0, 0)',
          borderColor: 'rgba(0, 0, 0, 0)',
        },
        box: probe.box,
      })
    }

    // Focus-obscured depends on scroll direction: forward Tab aligns
    // newly revealed elements with the viewport bottom, Shift+Tab with the
    // top — exactly where sticky headers live. When the walk completed a
    // full cycle, a backward pass re-observes every stop coming from the
    // other direction, and obscured is the union of both observations.
    if (cycleDetected && trap === null && stops.length > 1) {
      const byBackend = new Map(stops.map((stop) => [stop.backendNodeId, stop]))
      for (let back = 0; back <= stops.length; back++) {
        await page.keyboard.press('Shift+Tab')
        const probe = await page.evaluate<{
          scanIndex: number | null
          isBody: boolean
          obscured: boolean
        }>(probeScript)
        if (probe.isBody || probe.scanIndex === null) break
        const backendNodeId = index.backendByOrder[probe.scanIndex]
        if (backendNodeId === undefined) continue
        const stop = byBackend.get(backendNodeId)
        if (stop === undefined) break
        stop.obscured = stop.obscured || probe.obscured
      }
    }

    // Unnamed stops get the same fallback enumeration candidates use, so a
    // join by locatorKey (or backendNodeId) sees one identity per element.
    const fallbackCounters = new Map<string, number>()
    for (const stop of stops) {
      if (stop.index >= 0) continue
      const key = `${stop.landmark}|${stop.role}|${stop.name}`
      const next = (fallbackCounters.get(key) ?? -1) + 1
      fallbackCounters.set(key, next)
      stop.index = next
    }
    for (const stop of stops) {
      stop.locatorKey = buildLocatorKey(stop)
    }
    if (stops.length > 0 && !cycleDetected && !leftDocument && tabs >= maxTabs) {
      maxTabsReached = true
    }

    return {
      stops,
      totalTabs: tabs,
      cycleDetected,
      leftDocument,
      maxTabsReached,
      revisited,
      trap,
    }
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
        // Above the box, unless that would clip off the page top.
        const labelY = marker.y < 26 ? marker.y + marker.height + 14 : marker.y - 6
        ctx.fillStyle = '#b3261e'
        ctx.fillRect(marker.x - 2, labelY - 14, textWidth + 10, 18)
        ctx.fillStyle = '#ffffff'
        ctx.fillText(label, marker.x + 3, labelY)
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
