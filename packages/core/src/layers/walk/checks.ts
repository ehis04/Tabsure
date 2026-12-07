import { findingId, targetId } from '../../findings/id.js'
import type { Finding } from '../../findings/model.js'
import type { InteractiveCandidate } from './candidates.js'
import type { WalkResult } from './walk.js'

/**
 * The walk's findings. Both checks consume the candidate list and the
 * recorded focus path together: a control the mouse can reach but the
 * keyboard cannot is the gap between them; a trap is what the path does
 * when a widget refuses to let focus leave.
 */

function sortedById(findings: Finding[]): Finding[] {
  return findings.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/** Candidates the walk never focused: reachable by pointer, not by key. */
export function detectUnreachable(
  url: string,
  candidates: readonly InteractiveCandidate[],
  walk: WalkResult,
): Finding[] {
  const visited = new Set(walk.stops.map((stop) => stop.backendNodeId))
  // A confirmed trap ends the walk early: everything after the trap is
  // unreachable as a CONSEQUENCE of the trap, and the trap finding is the
  // actionable one, so those controls are not reported separately.
  const trapEndScan =
    walk.trap === null ? null : Math.max(...walk.trap.window.map((s) => s.scanIndex))
  const tid = targetId(url)
  const findings: Finding[] = []
  for (const candidate of candidates) {
    if (candidate.delegated) continue
    if (visited.has(candidate.backendNodeId)) continue
    if (trapEndScan !== null && candidate.scanIndex > trapEndScan) continue
    const described =
      candidate.name !== ''
        ? `A keyboard user cannot reach "${candidate.name}". It responds to the pointer but never receives keyboard focus.`
        : 'A keyboard user cannot reach this clickable element — it responds to the pointer but never receives keyboard focus.'
    const element = {
      role: candidate.role,
      name: candidate.name,
      locatorKey: candidate.locatorKey,
      selector: candidate.selector,
    }
    findings.push({
      id: findingId({
        ruleId: 'walk/unreachable',
        wcag: ['2.1.1'],
        targetId: tid,
        stepIndex: -1,
        locatorKey: candidate.locatorKey,
      }),
      ruleId: 'walk/unreachable',
      layer: 'walk',
      wcag: ['2.1.1'],
      kind: 'violation',
      severity: 'serious',
      target: { id: tid, url },
      element,
      message: described,
      evidence: [],
    })
  }
  return sortedById(findings)
}

/**
 * A focus trap: the path revisited an element mid-path (not the first
 * stop), the cycle is not inside a modal dialog, and the walk's behavioural
 * probes confirmed neither Escape nor Shift+Tab releases focus from the
 * cycle. One finding per trap, anchored at the element focus returns to.
 */
export function detectTrap(url: string, walk: WalkResult): Finding[] {
  if (!walk.cycleDetected || walk.trap === null) return []
  const { trap } = walk
  if (!trap.escapeStays || !trap.shiftTabStays) return []
  const anchor = trap.window[0]
  if (anchor === undefined) return []
  const element = {
    role: anchor.role,
    name: anchor.name,
    locatorKey: anchor.locatorKey,
    selector: anchor.selector,
  }
  const tid = targetId(url)
  const described =
    anchor.name !== ''
      ? `A keyboard user cannot leave "${anchor.name}": focus cycles within a group of ${trap.window.length} controls, and neither Escape nor Shift+Tab releases it.`
      : `A keyboard user cannot leave this control group: focus cycles within ${trap.window.length} controls, and neither Escape nor Shift+Tab releases it.`
  const finding: Finding = {
    id: findingId({
      ruleId: 'walk/trap',
      wcag: ['2.1.2'],
      targetId: tid,
      stepIndex: -1,
      locatorKey: anchor.locatorKey,
    }),
    ruleId: 'walk/trap',
    layer: 'walk',
    wcag: ['2.1.2'],
    kind: 'violation',
    severity: 'serious',
    target: { id: tid, url },
    element,
    message: described,
    evidence: [],
  }
  return [finding]
}
