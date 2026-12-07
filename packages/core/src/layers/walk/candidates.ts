import type { CDPSession, Page } from 'playwright'
import { buildLocatorKey } from '../../findings/locator-key.js'
import { LANDMARK_ROLES } from './landmarks.js'

/**
 * Layer 2 groundwork: every element a mouse user could operate, discovered
 * through three sources, because each catches what the others miss:
 *
 * 1. The accessibility tree — elements with an interactive role. Catches
 *    real controls, whatever they look like.
 * 2. CDP pointer listeners — elements with click/mousedown/pointerdown/
 *    touchstart handlers. Catches fake controls built from divs and spans.
 * 3. Computed cursor: pointer — catches the rest of the "looks clickable"
 *    set, including things whose only affordance is styling.
 *
 * A candidate found by any source is a candidate; `reasons` records which.
 *
 * Known M2 boundaries, by design:
 * - Frame content is invisible to all three sources (the walk runs in the
 *   top document); frame-aware discovery lands when a check needs it.
 * - Shadow DOM: elements with AX roles inside shadow trees are found by
 *   source 1 (the AX tree pierces shadow), but listener and cursor passes
 *   do not. Fake controls inside shadow roots are missed until that lands.
 * - Discovery is a snapshot: content added after the scan is not seen.
 * - Event delegation: frameworks attach their listeners to a root
 *   container, which then appears as a pointer-listener candidate on every
 *   page. A pointer-listener-only, unnamed candidate that CONTAINS other
 *   candidates is marked `delegated`: event plumbing, not a control. The
 *   reachability check skips delegated candidates.
 */

export type CandidateReason = 'tree-role' | 'pointer-listener' | 'cursor-pointer'

export interface InteractiveCandidate {
  role: string
  name: string
  landmark: string
  index: number
  locatorKey: string
  /** Evidence only; never part of a stable id. */
  selector: string
  backendNodeId: number
  reasons: readonly CandidateReason[]
  /** True when this is an event-delegation container, not a control. */
  delegated: boolean
}

const INTERACTIVE_ROLES = new Set([
  'button',
  'link',
  'textbox',
  'searchbox',
  'spinbutton',
  'checkbox',
  'radio',
  'switch',
  'slider',
  'combobox',
  'listbox',
  'option',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'tab',
  'tablist',
  'toolbar',
  'tree',
  'treegrid',
  'treeitem',
  'grid',
  'gridcell',
  'scrollbar',
  'dialog',
  'alertdialog',
])

const LISTENER_TYPES = new Set(['click', 'mousedown', 'pointerdown', 'touchstart'])

interface AxNode {
  nodeId: string
  parentId?: string
  backendDOMNodeId?: number
  ignored: boolean
  role?: { value?: string }
  name?: { value?: string }
}

interface DomNode {
  backendNodeId: number
  /** 1 for elements; other node types never map onto scan indices. */
  nodeType?: number
  children?: DomNode[]
}

interface CandidateDraft {
  role: string
  name: string
  landmark: string
  index: number
  selector: string
  backendNodeId: number
  scanIndex: number
  reasons: Set<CandidateReason>
  /** Assigned after all sources ran; see the delegation note above. */
  delegated?: boolean
}

export async function discoverCandidates(page: Page): Promise<InteractiveCandidate[]> {
  const client: CDPSession = await page.context().newCDPSession(page)
  try {
    // One document scan covers the cursor pass, inline onclick handlers and
    // the selector evidence for every element. Indices are positions in
    // document.querySelectorAll('*') — document order, like the CDP tree.
    const scan = await page.evaluate(() => {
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
      const all = [...document.querySelectorAll('*')]
      const selectors = all.map((el) => describe(el))
      const pointerCursor: { index: number; selector: string }[] = []
      const inlineHandlers: { index: number; selector: string }[] = []
      all.forEach((el, index) => {
        // SVG elements can be styled clickable too, not just HTMLElements.
        const styled = el instanceof HTMLElement || el instanceof SVGElement
        if (styled && getComputedStyle(el).cursor === 'pointer') {
          pointerCursor.push({ index, selector: selectors[index] ?? '' })
        }
        if (el.hasAttribute('onclick')) {
          inlineHandlers.push({ index, selector: selectors[index] ?? '' })
        }
      })
      return { selectors, pointerCursor, inlineHandlers }
    })

    const { root } = await client.send('DOM.getDocument', { depth: -1 })
    // Elements only, in document order — the same sequence the in-page scan
    // walks with querySelectorAll('*'), so scan indices map directly onto
    // these backend node ids. Text nodes and #document must not shift it.
    const backendByOrder: number[] = []
    const backendToScan = new Map<number, number>()
    const parentOf = new Map<number, number>()
    const walkTree = (node: DomNode, parentElement: number | undefined): void => {
      if (node.nodeType === 1) {
        const scanIndex = backendByOrder.length
        backendByOrder.push(node.backendNodeId)
        backendToScan.set(node.backendNodeId, scanIndex)
        if (parentElement !== undefined) parentOf.set(node.backendNodeId, parentElement)
        for (const child of node.children ?? []) walkTree(child, node.backendNodeId)
        return
      }
      for (const child of node.children ?? []) walkTree(child, parentElement)
    }
    walkTree(root as unknown as DomNode, undefined)

    const ax = await client.send('Accessibility.getFullAXTree', {})
    const byNodeId = new Map<string, AxNode>()
    const byBackend = new Map<number, AxNode>()
    for (const node of ax.nodes as AxNode[]) {
      byNodeId.set(node.nodeId, node)
      if (node.backendDOMNodeId !== undefined) {
        byBackend.set(node.backendDOMNodeId, node)
      }
    }

    const landmarkCache = new Map<string, string>()
    const landmarkOf = (node: AxNode): string => {
      const cached = landmarkCache.get(node.nodeId)
      if (cached !== undefined) return cached
      let landmark = 'document'
      let current: AxNode | undefined = node
      while (current !== undefined) {
        const role = current.role?.value
        if (role !== undefined && LANDMARK_ROLES.has(role)) {
          landmark = role
          break
        }
        current = current.parentId === undefined ? undefined : byNodeId.get(current.parentId)
      }
      landmarkCache.set(node.nodeId, landmark)
      return landmark
    }

    // Sibling index: the same enumeration the rules layer uses, so
    // locatorKeys agree between layers.
    const siblingIndex = new Map<string, number>()
    const counters = new Map<string, number>()
    for (const node of ax.nodes as AxNode[]) {
      if (node.ignored) continue
      const key = `${landmarkOf(node)}|${node.role?.value ?? ''}|${node.name?.value ?? ''}`
      const next = (counters.get(key) ?? -1) + 1
      counters.set(key, next)
      siblingIndex.set(node.nodeId, next)
    }

    const drafts = new Map<number, CandidateDraft>()
    const draftFor = (backendNodeId: number): CandidateDraft => {
      let draft = drafts.get(backendNodeId)
      if (draft === undefined) {
        const axNode = byBackend.get(backendNodeId)
        const named = axNode !== undefined && !axNode.ignored
        const scanIndex = backendToScan.get(backendNodeId) ?? Number.MAX_SAFE_INTEGER
        draft = {
          role: named ? (axNode?.role?.value ?? 'unknown') : 'unknown',
          name: named ? (axNode?.name?.value ?? '') : '',
          landmark: axNode === undefined ? 'document' : landmarkOf(axNode),
          // -1 marks candidates outside the named AX enumeration; their
          // index is assigned in scan order below so distinct elements can
          // never collide on one locatorKey.
          index: named ? (siblingIndex.get(axNode?.nodeId ?? '') ?? 0) : -1,
          selector: scan.selectors[scanIndex] ?? '',
          backendNodeId,
          scanIndex,
          reasons: new Set(),
        }
        drafts.set(backendNodeId, draft)
      }
      return draft
    }

    // Source 1: interactive roles in the accessibility tree.
    for (const node of ax.nodes as AxNode[]) {
      const role = node.role?.value
      if (node.ignored || role === undefined || !INTERACTIVE_ROLES.has(role)) continue
      if (node.backendDOMNodeId === undefined) continue
      draftFor(node.backendDOMNodeId).reasons.add('tree-role')
    }

    // Source 2: pointer listeners, checked on every DOM node — including
    // elements the accessibility tree ignores, which is where fake controls
    // built from divs live. Playwright types the getEventListeners call by
    // objectId only, so each node resolves first.
    for (const backendNodeId of backendByOrder) {
      const { object } = await client.send('DOM.resolveNode', { backendNodeId })
      const objectId = object.objectId
      if (objectId === undefined) continue
      const { listeners } = await client.send('DOMDebugger.getEventListeners', { objectId })
      if (listeners.some((listener) => LISTENER_TYPES.has(listener.type))) {
        draftFor(backendNodeId).reasons.add('pointer-listener')
      }
    }

    // Source 3: computed cursor: pointer, plus inline onclick handlers as
    // listener shorthand the page scan already knows about.
    for (const { index } of scan.pointerCursor) {
      const backendNodeId = backendByOrder[index]
      if (backendNodeId === undefined) continue
      draftFor(backendNodeId).reasons.add('cursor-pointer')
    }
    for (const { index } of scan.inlineHandlers) {
      const backendNodeId = backendByOrder[index]
      if (backendNodeId === undefined) continue
      draftFor(backendNodeId).reasons.add('pointer-listener')
    }

    // Unnamed candidates get their own enumeration in scan order, so two
    // cursor:pointer siblings never share a locatorKey.
    const fallbackCounters = new Map<string, number>()
    const orderedDrafts = [...drafts.values()].sort((a, b) => a.scanIndex - b.scanIndex)
    for (const draft of orderedDrafts) {
      if (draft.index >= 0) continue
      const key = `${draft.landmark}|${draft.role}|${draft.name}`
      const next = (fallbackCounters.get(key) ?? -1) + 1
      fallbackCounters.set(key, next)
      draft.index = next
    }

    // Event delegation: a pointer-listener-only, unnamed candidate that
    // contains other candidates is framework plumbing, not a control.
    const hasCandidateDescendant = (backendNodeId: number): boolean => {
      const descendants = new Set<number>()
      for (const other of orderedDrafts) {
        let current: number | undefined = other.backendNodeId
        while (current !== undefined) {
          current = parentOf.get(current)
          if (current === backendNodeId) {
            descendants.add(other.backendNodeId)
            break
          }
        }
      }
      return descendants.size > 0
    }
    for (const draft of orderedDrafts) {
      const onlyListener =
        draft.reasons.has('pointer-listener') &&
        draft.reasons.size === 1 &&
        !draft.reasons.has('cursor-pointer')
      draft.delegated =
        onlyListener && draft.name === '' && hasCandidateDescendant(draft.backendNodeId)
    }

    return orderedDrafts.map((draft) => ({
      role: draft.role,
      name: draft.name,
      landmark: draft.landmark,
      index: draft.index,
      locatorKey: buildLocatorKey(draft),
      selector: draft.selector,
      backendNodeId: draft.backendNodeId,
      reasons: [...draft.reasons].sort(),
      delegated: draft.delegated ?? false,
    }))
  } finally {
    await client.detach()
  }
}
