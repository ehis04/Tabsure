/** ARIA landmark roles, shared by candidate discovery and the tab walk so
 * locatorKeys agree across every layer. */
export const LANDMARK_ROLES: ReadonlySet<string> = new Set([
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
