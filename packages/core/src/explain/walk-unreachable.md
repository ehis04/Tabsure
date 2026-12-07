# walk/unreachable — Keyboard (WCAG 2.1.1)

## What the user experiences

The element responds to the mouse, but a keyboard user tabbing through the
page never lands on it. If it is the only way to do something — add to
basket, open a menu, submit a step — that task is impossible without a
pointer. Screen reader users browsing by focus are equally locked out: the
control never appears in their focus path.

## Who it affects

People who cannot use a mouse (motor impairments, RSI), screen reader users,
and anyone navigating by keyboard for speed or preference.

## How Tabsure detects it

Tabsure lists every element a mouse user could operate (accessibility-tree
roles, pointer listeners, pointer styling) and walks the page with Tab. Any
operable element the walk never focuses is unreachable by key — with these
honest exceptions, because a Tab-only walk is not the whole of keyboard
reachability: composite widgets (radio groups, tab lists, menus, list boxes)
move focus with arrow keys from their first Tab stop, so their unvisited
children are reachable, and their containers are never Tab targets. When a
confirmed trap ends the walk early, reachability beyond the trap is
unreported: the trap finding is the actionable one. A page whose entire tab
order exceeds the walk's limit produces no unreachable findings at all.

## Fix direction

Make the control a real focusable element: a `<button>` or `<a href>` for
actions, with an accessible name. If it must stay a div, add
`tabindex="0"` plus `role` and a keyboard handler that actually operates it.
