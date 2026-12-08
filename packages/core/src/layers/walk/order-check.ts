import { findingId, targetId } from '../../findings/id.js'
import type { Finding } from '../../findings/model.js'
import type { FocusStop, WalkResult } from './walk.js'

/**
 * Focus order jumps (2.4.3), reported as needs-review: a heuristic, never
 * a certainty, so it never fails CI by default.
 *
 * Two signals, one finding per instance:
 * - a single backwards jump of more than one viewport height (a skipped
 *   block of controls), or
 * - a run of consecutive backwards steps whose total exceeds one viewport
 *   height (a whole region whose visual order is reversed — the classic CSS
 *   `order` mistake, where every step is small but the walk is visibly
 *   climbing the page).
 *
 * A single jump must return afterwards — a jump with no return is likely a
 * deliberate "back to top". A sustained climb needs no return: the run
 * itself is the signal.
 */

/** Backwards movement must total one viewport (800px at the fixed viewport)
 * before it is worth a person's attention. */
export const ORDER_JUMP_THRESHOLD = 800

function baseFinding(stop: FocusStop, url: string, rise: number): Finding {
  const tid = targetId(url)
  return {
    id: findingId({
      ruleId: 'walk/order',
      wcag: ['2.4.3'],
      targetId: tid,
      stepIndex: -1,
      locatorKey: stop.locatorKey,
    }),
    ruleId: 'walk/order',
    layer: 'walk',
    wcag: ['2.4.3'],
    kind: 'needs-review',
    severity: 'moderate',
    target: { id: tid, url },
    element: {
      role: stop.role,
      name: stop.name,
      locatorKey: stop.locatorKey,
      selector: stop.selector,
    },
    message:
      stop.name !== ''
        ? `Focus appears to jump backwards up the page to "${stop.name}" (about ${Math.round(rise)}px in total) and later returns: the visual order and the focus order may disagree.`
        : `Focus appears to jump backwards up the page (about ${Math.round(rise)}px in total) and later returns: the visual order and the focus order may disagree.`,
    evidence: [],
  }
}

export function detectOrderJumps(url: string, walk: WalkResult): Finding[] {
  if (walk.stops.length < 2) return []
  const findings: Finding[] = []

  // Signal 1: single jumps over the threshold that return.
  for (let i = 1; i < walk.stops.length; i++) {
    const previous = walk.stops[i - 1]
    const current = walk.stops[i]
    if (previous === undefined || current === undefined) continue
    const jumpUp = previous.box.y - current.box.y
    if (jumpUp <= ORDER_JUMP_THRESHOLD) continue
    const returns = walk.stops
      .slice(i + 1)
      .some((stop) => stop.box.y > current.box.y + ORDER_JUMP_THRESHOLD)
    if (!returns) continue
    findings.push(baseFinding(current, url, jumpUp))
  }

  // Signal 2: runs of consecutive backwards steps whose total clears the
  // threshold. The run anchors on its first jumping stop.
  let runStart: number | null = null
  let runRise = 0
  for (let i = 1; i <= walk.stops.length; i++) {
    const previous = walk.stops[i - 1]
    const current = i < walk.stops.length ? walk.stops[i] : undefined
    if (previous === undefined) break
    const rise = current === undefined ? 0 : previous.box.y - current.box.y
    const movingUp = current !== undefined && rise > 0
    if (movingUp) {
      if (runStart === null) runStart = i
      runRise += rise
      continue
    }
    if (runStart !== null && runRise > ORDER_JUMP_THRESHOLD) {
      const anchor = walk.stops[runStart]
      if (anchor !== undefined) {
        // A sustained climb is its own signal: no return required. A
        // deliberate back-to-top control is a single jump, not a run.
        findings.push(baseFinding(anchor, url, runRise))
      }
    }
    runStart = null
    runRise = 0
  }

  const seen = new Set<string>()
  return findings
    .filter((finding) => {
      if (seen.has(finding.id)) return false
      seen.add(finding.id)
      return true
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}
