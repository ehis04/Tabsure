# walk/focus-obscured — Focus Not Obscured (Minimum) (WCAG 2.4.11)

## What the user experiences

Focus moves to a control, but a sticky header, footer or overlay covers it
completely. The keyboard user is focused on something they cannot see —
typing and pressing keys with no visual confirmation.

## Who it affects

Keyboard users and magnifier users, most severely on long pages where sticky
bars pin content over the focused area.

## How Tabsure detects it

While focus lands on each control during the tab walk, Tabsure samples a
grid of points across the element's box and checks which element is actually
on top there. When the focused control — or a descendant — is on top at no
point at all, focus is fully obscured. Partial obscuring is not reported:
the criterion's minimum is "not entirely hidden".

## Fix direction

Add scroll padding (`scroll-padding-top`) so focused elements land clear of
sticky bars, or make the bar shrink away when it would cover focus. Reserve
layout space for fixed bars instead of letting content slide beneath them.
