# walk/order — Focus Order (WCAG 2.4.3), needs review

## What the user experiences

Focus moves somewhere unexpected on the page — visibly backwards, up past a
screenful of content — then continues on. A keyboard or screen reader user
loses their mental map: the reading order and the focus order disagree.

## Who it affects

Keyboard users most of all; screen reader users get the less jarring but
still confusing mismatch between reading order and focus order.

## How Tabsure detects it

During the tab walk, Tabsure compares each stop's page position with the
previous stop's. A jump of more than one viewport height (800px at the fixed
viewport) that later returns is worth a person's attention; smaller steps
(skip links, modest layout flow) are deliberate or noise.

This is a heuristic, so the finding is `needs-review`: it never fails CI by
default. A person confirms whether the order is genuinely wrong (CSS
`order`, floats, misplaced DOM) or intentional (a "back to top" control).

## Fix direction

Make the DOM order match the visual order: reorder the markup, or reserve
CSS `order` for genuinely equivalent alternatives. If the jump is
intentional, note it in the PR and let the reviewer dismiss the finding.
