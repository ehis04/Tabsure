import type { CDPSession, Page } from 'playwright'
import { COMPOSITE_ROLES, LANDMARK_ROLES } from './landmarks.js'

/**
 * The shared accessibility-tree index: one CDP snapshot of the AX tree and
 * the element order, exposed as the maps every walk-layer source needs —
 * so landmarks, sibling indexes and locatorKeys agree across sources, and
 * so the per-source code stays thin.
 */

export interface AxNode {
  nodeId: string
  parentId?: string
  backendDOMNodeId?: number
  ignored: boolean
  role?: { value?: string }
  name?: { value?: string }
}

export interface CompositeAncestor {
  backendNodeId: number
  role: string
}

export interface AxIndex {
  /** Element backend node ids in document order (aligned with querySelectorAll('*')). */
  backendByOrder: number[]
  backendToScan: Map<number, number>
  /** Nearest ancestor element, for containment questions (delegation). */
  parentOf: Map<number, number>
  byNodeId: Map<string, AxNode>
  byBackend: Map<number, AxNode>
  landmarkOf: (node: AxNode) => string
  siblingIndexOf: (node: AxNode) => number
  /** Nearest composite ancestor (radiogroup, tablist, ...) or null. */
  compositeAncestorOf: (node: AxNode) => CompositeAncestor | null
  detach: () => Promise<void>
}

interface DomTreeWalker {
  backendNodeId: number
  nodeType?: number
  children?: DomTreeWalker[]
}

export async function buildAxIndex(page: Page): Promise<AxIndex> {
  const client: CDPSession = await page.context().newCDPSession(page)
  const { root } = await client.send('DOM.getDocument', { depth: -1 })
  // Elements only, in document order — the same sequence an in-page
  // querySelectorAll('*') walk produces, so scan indices map directly.
  const backendByOrder: number[] = []
  const backendToScan = new Map<number, number>()
  const parentOf = new Map<number, number>()
  const walkTree = (node: DomTreeWalker, parentElement: number | undefined): void => {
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
  walkTree(root as unknown as DomTreeWalker, undefined)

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

  // Sibling index: enumerate non-ignored AX nodes in tree order (= document
  // order) grouped by landmark + role + name — the same enumeration the
  // rules layer's enrichment uses, so locatorKeys agree across layers.
  const siblingIndex = new Map<string, number>()
  const counters = new Map<string, number>()
  for (const node of ax.nodes as AxNode[]) {
    if (node.ignored) continue
    const key = `${landmarkOf(node)}|${node.role?.value ?? ''}|${node.name?.value ?? ''}`
    const next = (counters.get(key) ?? -1) + 1
    counters.set(key, next)
    siblingIndex.set(node.nodeId, next)
  }

  const compositeCache = new Map<string, CompositeAncestor | null>()
  const compositeAncestorOf = (node: AxNode): CompositeAncestor | null => {
    if (compositeCache.has(node.nodeId)) return compositeCache.get(node.nodeId) ?? null
    let found: CompositeAncestor | null = null
    let current: AxNode | undefined =
      node.parentId === undefined ? undefined : byNodeId.get(node.parentId)
    while (current !== undefined) {
      const role = current.role?.value
      if (role !== undefined && COMPOSITE_ROLES.has(role)) {
        found =
          current.backendDOMNodeId === undefined
            ? null
            : { backendNodeId: current.backendDOMNodeId, role }
        break
      }
      current = current.parentId === undefined ? undefined : byNodeId.get(current.parentId)
    }
    compositeCache.set(node.nodeId, found)
    return found
  }

  return {
    backendByOrder,
    backendToScan,
    parentOf,
    byNodeId,
    byBackend,
    landmarkOf,
    siblingIndexOf: (node) => siblingIndex.get(node.nodeId) ?? 0,
    compositeAncestorOf,
    detach: () => client.detach(),
  }
}
