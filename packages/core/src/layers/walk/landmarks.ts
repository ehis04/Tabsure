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
  'alertdialog',
  'application',
])

/**
 * Composite widget roles: their children are reached with arrow keys
 * inside the composite (per the ARIA Authoring Practices), and Tab enters
 * the composite once. The reachability check uses this to reason honestly
 * about Tab-only walks; the roles below are also never direct Tab targets
 * themselves.
 */
export const COMPOSITE_ROLES: ReadonlySet<string> = new Set([
  'radiogroup',
  // fieldset maps to the AX group role; native radio groups live inside it.
  // Only composite-child roles (radio, option, tab, ...) get arrow-key
  // reachability reasoning, so generic groups cannot over-trigger.
  'group',
  'listbox',
  'menu',
  'menubar',
  'tablist',
  'tree',
  'treegrid',
  'grid',
])

/** Roles of children that live inside a composite and move by arrows. */
export const COMPOSITE_CHILD_ROLES: ReadonlySet<string> = new Set([
  'radio',
  'option',
  'tab',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'treeitem',
  'gridcell',
])
