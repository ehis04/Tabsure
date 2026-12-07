# walk/trap — No Keyboard Trap (WCAG 2.1.2)

## What the user experiences

Focus enters a widget and cannot get out. Tab cycles within a small group of
controls, and neither Escape nor Shift+Tab releases focus. For a keyboard or
screen reader user the rest of the page effectively disappears.

## Who it affects

Every keyboard user; most severely screen reader users, who receive no
signal that focus is stuck.

## How Tabsure detects it

During the tab walk, focus returning to an element in the middle of the path
starts a cycle. Tabsure probes from inside the cycle: Escape, then
Shift+Tab. If focus stays inside, it is a trap. Cycles inside a modal dialog
are not reported: dialogs are supposed to contain focus until closed.

## Fix direction

Let Tab leave the widget after its last control, and make Escape close or
release it. A date picker, for example, should move focus out when the user
Tabs past its last cell, and Escape should dismiss it.
