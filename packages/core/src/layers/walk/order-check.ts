import { findingId, targetId } from '../../findings/id.js'
import type { Finding } from '../../findings/model.js'
import type { FocusStop, WalkResult } from './walk.js'

/**
 * Focus order jumps (2.4.3), reported as needs-review: a heuristic, never
 * a certainty, so it never fails CI by default.
 *
 * Two signals, one finding per instance:
 * - a single backwards jump of more than one viewport height (a skipped
 *   block of controls) that later returns — a deliberate back-to-top has
 *   no return and must stay unflagged, which is why single steps always go
 *   through the return guard; and
 * - a run of two or more consecutive backwards steps whose total exceeds
 *   one viewport height — the CSS `order` mistake, where focus climbs the
 *   page in small steps. The sustained climb is its own signal: no return
 *   is required, because a back-to-top link is one step, not a run.
 */

/** Backwards movement must total one viewport (800px at the fixed viewport)
 * before it is worth a person's attention. */
export const ORDER_JUMP_THRESHOLD = 800

function baseFinding(stop: FocusStop, url: string, message: string): Finding {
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
    message,
    evidence: [],
  }
}

function named(stop: FocusStop, text: string): string {
  return stop.name !== '' ? text.replace('this control', `"${stop.name}"`) : text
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
    findings.push(
      baseFinding(
        current,
        url,
        named(
          current,
          `Focus appears to jump backwards up the page to this control (about ${Math.round(jumpUp)}px) and later returns: the visual order and the focus order may disagree.`,
        ),
      ),
    )
  }

  // Signal 2: runs of two or more consecutive backwards steps whose total
  // clears the threshold. Single steps never reach here — they went
  // through signal 1's return guard, or they are below the threshold.
  // The run anchors on its first climbing stop.
  let runStart: number | null = null
  let runRise = 0
  let runSteps = 0
  const flushRun = (endIndex: number): void => {
    if (runStart === null) return
    if (runSteps >= 2 && runRise > ORDER_JUMP_THRESHOLD) {
      const anchor = walk.stops[runStart]
      if (anchor !== undefined) {
        findings.push(
          baseFinding(
            anchor,
            url,
            named(
              anchor,
              `Focus climbs backwards up the page across ${runSteps} steps (about ${Math.round(runRise)}px in total): the visual order and the focus order may disagree.`,
            ),
          ),
        )
      }
    }
    void endIndex
    runStart = null
    runRise = 0
    runSteps = 0
  }
  for (let i = 1; i <= walk.stops.length; i++) {
    const previous = walk.stops[i - 1]
    const current = i < walk.stops.length ? walk.stops[i] : undefined
    if (previous === undefined) break
    const rise = current === undefined ? 0 : previous.box.y - current.box.y
    if (current !== undefined && rise > 0) {
      if (runStart === null) runStart = i
      runRise += rise
      runSteps += 1
      continue
    }
    flushRun(i)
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
