import type { CDPSession, Page } from 'playwright'
import type { ElementInfo } from './convert.js'

/**
 * Resolves axe's selectors to role, accessible name, landmark and index
 * through the accessibility tree, so finding ids never depend on CSS.
 *
 * One CDP pass per page: the full AX tree (each node carries its
 * backendDOMNodeId) plus DOM.querySelector → describeNode to map each
 * selector to its AX node.
 */

const LANDMARK_ROLES = new Set([
  'main',
  'navigation',
  'banner',
  'contentinfo',
  'complementary',
  'form',
  'search',
  'region',
  'dialog',
  'application',
])

interface DescribeElementsResult {
  infos: ReadonlyMap<string, ElementInfo>
  /** Selectors axe reported that resolved to nothing (or to ignored nodes). */
  unresolved: readonly string[]
}

export async function describeElements(
  page: Page,
  selectors: readonly string[],
): Promise<DescribeElementsResult> {
  const client: CDPSession = await page.context().newCDPSession(page)
  try {
    const { root } = await client.send('DOM.getDocument', { depth: -1 })
    const { nodes } = await client.send('Accessibility.getFullAXTree', {})
    type AxNode = (typeof nodes)[number]

    const byNodeId = new Map<string, AxNode>()
    const byBackend = new Map<number, AxNode>()
    for (const node of nodes) {
      byNodeId.set(node.nodeId, node)
      if (!node.ignored && node.backendDOMNodeId !== undefined) {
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

    // Sibling index: enumerate non-ignored nodes in tree order (= document
    // order) grouped by landmark + role + name.
    const siblingIndex = new Map<string, number>()
    const counters = new Map<string, number>()
    for (const node of nodes) {
      if (node.ignored) continue
      const key = `${landmarkOf(node)}|${node.role?.value ?? ''}|${node.name?.value ?? ''}`
      const next = (counters.get(key) ?? -1) + 1
      counters.set(key, next)
      siblingIndex.set(node.nodeId, next)
    }

    const infos = new Map<string, ElementInfo>()
    const unresolved: string[] = []
    for (const selector of selectors) {
      const found = await describeBySelector(client, root.nodeId, selector)
      const axNode = found === undefined ? undefined : byBackend.get(found)
      if (axNode === undefined) {
        unresolved.push(selector)
        continue
      }
      infos.set(selector, {
        role: axNode.role?.value ?? 'unknown',
        name: axNode.name?.value ?? '',
        landmark: landmarkOf(axNode),
        index: siblingIndex.get(axNode.nodeId) ?? 0,
      })
    }
    return { infos, unresolved }
  } finally {
    await client.detach()
  }
}

async function describeBySelector(
  client: CDPSession,
  rootId: number,
  selector: string,
): Promise<number | undefined> {
  const { nodeId } = await client.send('DOM.querySelector', { nodeId: rootId, selector })
  if (nodeId === 0) return undefined
  const { node } = await client.send('DOM.describeNode', { nodeId })
  return node.backendNodeId
}
