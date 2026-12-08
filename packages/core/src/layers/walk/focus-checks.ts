import type { Page } from 'playwright'
import { findingId, targetId } from '../../findings/id.js'
import type { Finding } from '../../findings/model.js'
import type { FocusStop, FocusStyles, WalkResult } from './walk.js'

/**
 * Focus visibility and obscuring checks.
 *
 * `walk/focus-not-visible` (2.4.7): at each stop, the computed styles that
 * commonly draw focus indicators are compared against the element's
 * unfocused state. If nothing changes, a screenshot pair (focused vs
 * blurred, cropped to the element's box) decides: a pixel-diff ratio below
 * FOCUS_DIFF_THRESHOLD means focus lands with no visible effect. The
 * threshold is generous — anti-aliasing wobble is tolerated — and its value
 * is the documented contract of this check.
 *
 * `walk/focus-obscured` (2.4.11): recorded during the walk itself, at the
 * moment focus lands (scroll position matters): every grid point of the
 * focused box covered by other content.
 */

/** Fewer than 0.5% of pixels differing (per-channel tolerance 16/255)
 * between the focused and blurred crops means focus is invisible. */
export const FOCUS_DIFF_THRESHOLD = 0.005

function stylesDiffer(atFocus: FocusStyles, unfocused: FocusStyles): boolean {
  return (
    atFocus.outlineStyle !== unfocused.outlineStyle ||
    atFocus.outlineWidth !== unfocused.outlineWidth ||
    atFocus.boxShadow !== unfocused.boxShadow ||
    atFocus.backgroundColor !== unfocused.backgroundColor ||
    atFocus.borderColor !== unfocused.borderColor
  )
}

function sortedById(findings: Finding[]): Finding[] {
  return findings.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

function baseFinding(
  ruleId: string,
  wcag: readonly string[],
  stop: FocusStop,
  url: string,
  message: string,
): Finding {
  const tid = targetId(url)
  return {
    id: findingId({ ruleId, wcag, targetId: tid, stepIndex: -1, locatorKey: stop.locatorKey }),
    ruleId,
    layer: 'walk',
    wcag: [...wcag],
    kind: 'violation',
    severity: 'serious',
    target: { id: tid, url },
    element: {
      role: stop.role,
      name: stop.name,
      locatorKey: stop.locatorKey,
      selector: stop.selector,
    },
    message,
    evidence: [],
  }
}

const READ_STYLES = `(() => {
  const all = document.querySelectorAll('*')
  const el = all[INDEX]
  if (!(el instanceof HTMLElement)) return null
  const styles = getComputedStyle(el)
  return {
    outlineStyle: styles.outlineStyle,
    outlineWidth: styles.outlineWidth,
    boxShadow: styles.boxShadow,
    backgroundColor: styles.backgroundColor,
    borderColor: styles.borderColor,
  }
})()`

/**
 * Detects invisible focus. Needs the live page: unfocused styles are read
 * after the walk (the walk's blur first clears whatever holds focus), and
 * style-suspects are confirmed by an in-page screenshot-pair diff so no
 * image decoding dependency enters the tree.
 */
export async function detectFocusNotVisible(
  url: string,
  page: Page,
  walk: WalkResult,
): Promise<Finding[]> {
  if (walk.stops.length === 0) return []
  // Clear focus so unfocused style reads are honest.
  await page.evaluate(() => {
    const active = document.activeElement
    if (active instanceof HTMLElement && active !== document.body) active.blur()
  })

  const findings: Finding[] = []
  for (const stop of walk.stops) {
    // Text-entry controls show a caret when focused, which counts as a
    // visible focus indicator (2.4.7 understanding doc). Screenshot pairs
    // cannot see the caret — Playwright never paints it — so these stops
    // are never flagged by this check; read-only fields never reach here
    // because the walk records them as not caret-bearing.
    if (stop.caretBearing) continue
    // Only focusable elements can hold focus; skip stops that blur away
    // (e.g. non-HTMLElement text targets recorded by AX trees).
    const unfocused = await page.evaluate<FocusStyles | null>(
      READ_STYLES.replace('INDEX', String(stop.scanIndex)),
    )
    if (unfocused === null) continue
    if (stylesDiffer(stop.focusStyles, unfocused)) continue

    // Style suspect: confirm with a screenshot pair cropped to the box.
    // The walk's box was recorded page-anchored; the crop must be viewport
    // relative at re-focus time (focus auto-scrolls the element into view).
    // Caret painting is disabled for the pair: blinking is wall-clock, and
    // a caret caught mid-blink would make the ratio nondeterministic. The
    // rule goes into an adopted stylesheet because injecting a <style>
    // element would shift every querySelectorAll index this check reads.
    const caretApplied = await page.evaluate(() => {
      const sheet = new CSSStyleSheet()
      sheet.insertRule('* { caret-color: transparent !important }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      return true
    })
    try {
      const viewport = page.viewportSize()
      if (viewport === null) continue
      await page.evaluate((index: number) => {
        const all = document.querySelectorAll('*')
        const el = all[index]
        if (el instanceof HTMLElement) el.focus()
      }, stop.scanIndex)
      const rect = await page.evaluate<{ x: number; y: number; width: number; height: number }>(
        '(() => { const all = document.querySelectorAll("*"); const el = all[INDEX]; if (el === undefined) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height } })()'.replace(
          'INDEX',
          String(stop.scanIndex),
        ),
      )
      if (rect === null || rect.width === 0 || rect.height === 0) continue
      const clip = {
        x: Math.max(0, rect.x - 4),
        y: Math.max(0, rect.y - 4),
        width: Math.min(rect.width + 8, viewport.width),
        height: Math.min(rect.height + 8, viewport.height),
      }
      const focusedPng = await page.screenshot({ clip })
      await page.evaluate(() => {
        const active = document.activeElement
        if (active instanceof HTMLElement && active !== document.body) active.blur()
      })
      const blurredPng = await page.screenshot({ clip })

      const ratio = await pixelDiffRatio(page, focusedPng, blurredPng)
      console.error('DBG', stop.name, 'ratio', ratio, 'clip', JSON.stringify(clip))
      if (ratio === null) continue
      if (ratio < FOCUS_DIFF_THRESHOLD) {
        findings.push(
          baseFinding(
            'walk/focus-not-visible',
            ['2.4.7'],
            stop,
            url,
            stop.name !== ''
              ? `A keyboard user cannot see where focus is: "${stop.name}" draws no visible focus indicator when focused.`
              : 'A keyboard user cannot see where focus is: this control draws no visible focus indicator when focused.',
          ),
        )
      }
    } finally {
      await page.evaluate(() => {
        // Drop the caret rule again: the adopted sheet is the last one.
        const sheets = [...document.adoptedStyleSheets]
        document.adoptedStyleSheets = sheets.slice(0, -1)
      })
      void caretApplied
    }
  }
  return sortedById(findings)
}

/** The screenshot pair diff, computed in-page on two canvases. */
async function pixelDiffRatio(
  page: Page,
  focusedPng: Buffer,
  blurredPng: Buffer,
): Promise<number | null> {
  const payloads: [string, string] = [
    `data:image/png;base64,${focusedPng.toString('base64')}`,
    `data:image/png;base64,${blurredPng.toString('base64')}`,
  ]
  return page.evaluate(async ([focused, blurred]: [string, string]) => {
    const load = (data: string): Promise<ImageBitmap> =>
      fetch(data)
        .then((response) => response.blob())
        .then((blob) => createImageBitmap(blob))
    const bitmaps = await Promise.all([load(focused), load(blurred)])
    const a = bitmaps[0]
    const b = bitmaps[1]
    if (a === undefined || b === undefined) return null
    if (a.width !== b.width || a.height !== b.height) return null
    const canvasA = document.createElement('canvas')
    canvasA.width = a.width
    canvasA.height = a.height
    const ctxA = canvasA.getContext('2d')
    const canvasB = document.createElement('canvas')
    canvasB.width = b.width
    canvasB.height = b.height
    const ctxB = canvasB.getContext('2d')
    if (ctxA === null || ctxB === null) return null
    ctxA.drawImage(a, 0, 0)
    ctxB.drawImage(b, 0, 0)
    const dataA = ctxA.getImageData(0, 0, a.width, a.height).data
    const dataB = ctxB.getImageData(0, 0, b.width, b.height).data
    const tolerance = 16
    let differing = 0
    const total = dataA.length / 4
    for (let i = 0; i < dataA.length; i += 4) {
      const ra = dataA[i]
      const ga = dataA[i + 1]
      const ba = dataA[i + 2]
      const rb = dataB[i]
      const gb = dataB[i + 1]
      const bb = dataB[i + 2]
      if (
        ra === undefined ||
        ga === undefined ||
        ba === undefined ||
        rb === undefined ||
        gb === undefined ||
        bb === undefined
      ) {
        return null
      }
      const dr = Math.abs(ra - rb)
      const dg = Math.abs(ga - gb)
      const db = Math.abs(ba - bb)
      if (dr > tolerance || dg > tolerance || db > tolerance) differing++
    }
    return total === 0 ? null : differing / total
  }, payloads)
}

/** Detects fully obscured focus stops (data recorded during the walk). */
export function detectObscured(url: string, walk: WalkResult): Finding[] {
  const findings: Finding[] = []
  for (const stop of walk.stops) {
    if (!stop.obscured) continue
    findings.push(
      baseFinding(
        'walk/focus-obscured',
        ['2.4.11'],
        stop,
        url,
        stop.name !== ''
          ? `A keyboard user cannot see "${stop.name}" when it has focus: other content covers it entirely.`
          : 'A keyboard user cannot see this control when it has focus: other content covers it entirely.',
      ),
    )
  }
  return sortedById(findings)
}
