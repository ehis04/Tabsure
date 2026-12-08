# walk/focus-not-visible — Focus Visible (WCAG 2.4.7)

## What the user experiences

Focus arrives on a control and nothing on screen changes. A keyboard user
loses their place; a sighted screen magnifier user follows focus and sees it
vanish between controls.

## Who it affects

Keyboard users, people with low vision using magnification, and anyone whose
attention follows the focus ring.

## How Tabsure detects it

At each focus stop, the computed styles that usually draw focus indicators
(outline, box shadow, background, border) are compared with the element's
unfocused state. When nothing changes, a screenshot pair — the element's box
focused, then blurred — settles it: fewer than 0.5% of pixels differing (with
a 16/255 per-channel tolerance for anti-aliasing) counts as invisible. Both
thresholds are the documented contract of this check.

## Fix direction

Give every focusable element a visible focus state: a 2px or thicker outline
with 3:1 contrast against both the element and its background, or an
equally visible custom indicator. Never remove the outline without replacing
it.
