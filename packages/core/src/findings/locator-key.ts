/**
 * The locatorKey identifies an element the way assistive technology does:
 * role plus accessible name, anchored to the nearest landmark, disambiguated
 * by index among same role-and-name siblings inside that landmark. It never
 * contains a CSS selector, a class name or a generated id, so it survives
 * rebuilds — which is what keeps finding IDs stable across builds.
 */

export interface LocatorKeyParts {
  /** Computed role from the accessibility tree. */
  role: string
  /** Accessible name. */
  name: string
  /** Nearest landmark role (e.g. "main", "navigation"), or "document" when none. */
  landmark: string
  /** Zero-based index among same role-and-name siblings inside the landmark. */
  index: number
}

/** `main>button:"Add to basket"#0` — landmark, role, quoted name, index. */
export function buildLocatorKey(parts: LocatorKeyParts): string {
  return `${parts.landmark}>${parts.role}:${JSON.stringify(parts.name)}#${parts.index}`
}

/** Parses a locatorKey back into its parts. Throws on malformed input. */
export function parseLocatorKey(key: string): LocatorKeyParts {
  // Landmarks and roles are simple tokens: if the key's landmark or role
  // segment could swallow a separator, the key did not come from
  // buildLocatorKey, and refusing is safer than mis-splitting it.
  const match = /^(?<landmark>[^>:]+)>(?<role>[^:>:]+):(?<name>".*")#(?<index>\d+)$/u.exec(key)
  const groups = match?.groups
  if (
    groups === undefined ||
    groups.landmark === undefined ||
    groups.role === undefined ||
    groups.name === undefined ||
    groups.index === undefined
  ) {
    throw new Error(`malformed locatorKey: ${key}`)
  }
  const name: unknown = JSON.parse(groups.name)
  if (typeof name !== 'string') {
    throw new Error(`malformed locatorKey name: ${key}`)
  }
  return {
    role: groups.role,
    name,
    landmark: groups.landmark,
    index: Number.parseInt(groups.index, 10),
  }
}
