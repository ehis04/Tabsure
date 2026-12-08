# Journey format (version 1)

A journey file is a small YAML document that describes a task the way a
keyboard or screen reader user performs it: every control is located by its
role and accessible name, never by CSS or test IDs, and every operation
happens through key presses. The schema lives in
`packages/journeys/src/schema.ts` (zod, the single source of truth) and is
published as `schemas/journeys.v1.json` for editors.

## The file

```yaml
version: 1
journeys:
  - name: checkout            # kebab-case, how the CLI names the journey
    start: /products/123      # a path from the site root
    steps:
      - activate: { role: button, name: "Add to basket" }
      - expect_announcement: { contains: "added to basket" }
      - activate: { role: link, name: "Basket" }
      - activate: { role: button, name: "Checkout" }
      - expect_focus_in: { role: dialog, name: "Payment" }
      - fill: { role: textbox, name: "Card number", value: "4242 4242 4242 4242" }
      - press: Enter
      - expect_announcement: { contains: "Enter an expiry date" }
      - expect_url: { matches: "/checkout/review" }
```

## Steps

Every step is exactly one key: the step type. A step with two operations is
two steps.

| Step | Payload | What it does |
|---|---|---|
| `activate` | target | Operates a control: Enter for links, Enter or Space for buttons |
| `fill` | target + `value` | Types the value into a text field |
| `select` | target + `value` | Chooses the value in a listbox or combobox |
| `check` | target | Sets a checkbox or radio to true |
| `press` | key name | Sends one key: Enter, Tab, Escape, Space, an arrow key, Home, End, PageUp, PageDown, Backspace, Delete, or a letter |
| `expect_focus_in` | target | Asserts focus moved inside a container (e.g. a dialog) |
| `expect_focus_on` | target | Asserts focus is on a specific control |
| `expect_announcement` | `contains` | Asserts text reached the announcement log |
| `expect_url` | `matches` | Asserts the URL contains a substring or matches a pattern |
| `expect_visible` | target | Asserts the control is on the page and visible |
| `wait_for` | `visible: target` | Waits until the control appears; a condition, never a duration |

A target is `{ role, name }` — an ARIA role and the accessible name a
screen reader would announce. `role: button, name: "Add to basket"` is the
button whatever it looks like and whatever classes the build gave it.

## Design rules

- **Keyboard only.** The runner reaches controls by pressing Tab (and
  Shift+Tab), and arrow keys inside composite widgets per the ARIA
  Authoring Practices. It never clicks and never fills by API.
- **Role and name only.** Locating works through the accessibility tree.
  CSS selectors and test IDs never appear in a journey.
- **Conditions, never durations.** `wait_for` waits on a visible control.
  There is no "wait 500ms" step, and the runner has no sleeps.
- **Errors point at the file.** A bad journey file produces
  `file:line:column — message` with a fix hint, from the parser — never a
  stack trace.

## Validation

`pnpm fixtures:validate` checks the fixture catalogue;
`schemas/journeys.v1.json` is the editor-facing schema (its step payload is
loosely typed — the precise per-step validation is enforced at parse time
by the zod model, which JSON Schema cannot express).
