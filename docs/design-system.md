# Design system

Source of truth for UI decisions: the HTML evidence report (`packages/report`) and the benchmark results page (`site/`). Read before any UI work; the `ui-implementation` skill is the procedure.
Where tokens live in code: `packages/report/src/theme/tokens.css` (created with the report in M4). This file describes them; the code defines them.

## Principles

1. **Evidence first.** The step, the screenshot and the WCAG criterion are always visible together. A finding is never summarised without a way to see what happened.
2. **Calm and factual.** Severity is ranked and explained, not shouted. No alarm colours on everything; colour never carries meaning alone.
3. **WCAG 2.2 AA as the floor, light and dark.** Contrast ratios are checked by a script and recorded in this file.
4. **One self-contained file.** The HTML report inlines its CSS, uses system fonts only and makes no external requests, so a compliance team can file it as-is.

## Colour

Light mode:

| Token | Value | Use | Contrast on surface |
|---|---|---|---|
| `--color-primary` | `#1F4FD1` | Primary actions, links, focus ring | 6.78:1 on `#FFFFFF` |
| `--color-primary-hover` | `#183FA8` | Hover/pressed state of primary | 9.07:1 on `#FFFFFF` |
| `--color-surface` | `#FFFFFF` | Page and card backgrounds | — |
| `--color-surface-muted` | `#F5F6F8` | Secondary backgrounds, table stripes | — |
| `--color-text` | `#14161A` | Body text | 18.11:1 on `#FFFFFF` |
| `--color-text-muted` | `#5B6170` | Secondary text | 6.20:1 on `#FFFFFF`, 5.73:1 on `#F5F6F8` |
| `--color-border` | `#D9DCE3` | Decorative dividers only (not on controls) | — |
| `--color-border-strong` | `#6E7686` | Input and control borders | 4.57:1 on `#FFFFFF`, 4.22:1 on `#F5F6F8` |
| `--color-danger` | `#B3261E` | Blocker severity, destructive actions | 6.54:1 on `#FFFFFF` |
| `--color-warning` | `#8A5A00` | Serious severity | 5.93:1 on `#FFFFFF` |
| `--color-info` | `#1F4FD1` | Moderate severity (same blue as primary) | 6.27:1 on `#F5F6F8` |

Severity `minor` uses `--color-text-muted`; every severity is shown as text plus an icon, never colour alone.

Dark mode (the report honours `prefers-color-scheme`):

| Token | Value | Notes |
|---|---|---|
| `--color-surface` | `#1B1D23` | 15.30:1 with `--color-text` |
| `--color-surface-muted` | `#14161A` | 16.45:1 with `--color-text` |
| `--color-text` | `#F2F4F8` | |
| `--color-text-muted` | `#A8B0BF` | 7.72:1 on `#1B1D23` |
| `--color-primary` | `#8FB4FF` | 8.13:1 on `#1B1D23` |
| `--color-border` | `#3A404D` | Decorative dividers |
| `--color-border-strong` | `#8A93A3` | 5.44:1 on `#1B1D23` |
| `--color-danger` | `#FFB4AB` | 9.92:1 on `#1B1D23` |
| `--color-warning` | `#FFD8A8` | 12.55:1 on `#1B1D23` |

Ratios above were computed with the WCAG 2.x relative-luminance formula on 5 December 2026; the check script re-computes them in CI from `tokens.css` once the report exists (M4).

## Typography

Font: system stack (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`). Base size 16px; never below 14px for body text. No web fonts.

| Token | Size / line-height | Use |
|---|---|---|
| `--text-xs` | 12/16 | Captions, badges only |
| `--text-sm` | 14/20 | Secondary text, table cells |
| `--text-base` | 16/24 | Body |
| `--text-lg` | 18/28 | Card titles, finding summaries |
| `--text-xl` | 24/32 | Report title (h1) |
| `--text-2xl` | 30/36 | Results page hero only |

## Spacing, radius, elevation

- Spacing scale (4px base): `4, 8, 12, 16, 24, 32, 48, 64`, exposed as `--space-1` … `--space-8`.
- Radius: `--radius-sm 4px` (inputs), `--radius-md 8px` (cards, buttons), `--radius-full` (pills, badges).
- Shadows: `--shadow-sm` (cards), `--shadow-lg` (dialogs, popovers). No other shadows. Both must reach 3:1 against the surface behind them.

## Layout and breakpoints

| Name | Min width | Notes |
|---|---|---|
| `sm` | 640px | |
| `md` | 768px | Sidebar collapses below this |
| `lg` | 1024px | |
| `xl` | 1280px | Max content width 1200px |

The report must also reflow at 320px wide (it is held to WCAG 1.4.10 like any page it judges) and print cleanly to PDF at A4.

## Components

Location: `packages/report/src/components/` (created in M4). Use these before building anything new.

| Component | Use for | Notes |
|---|---|---|
| `FindingTable` | Findings list | Real table with headers; sortable by severity and WCAG SC; the default sort is stable (by ID) |
| `SeverityBadge` | Severity display | Text plus icon; never colour alone |
| `StepTimeline` | Journey steps | Screenshot, announcement log and key presses per step, always visible together |
| `EvidenceFigure` | Screenshots | `<figure>` with alt text saying what the screenshot shows, e.g. "Focus on the 'Pay now' button, hidden under the sticky header" |
| `WcagRef` | Criterion links | SC number, title, level, Understanding URL; EN 301 549 clause where one-to-one |
| `SummaryCard` | Counts | New, fixed and unchanged counts for the PR comment |

## Voice and tone

- Plain English, short sentences, UK/Irish spelling (colour, organise).
- Say what failed and what the user experienced: "A keyboard user can't reach 'Add to basket'."
- Then the fix direction: "Give the button a focusable element or an accessible name."
- Never claim a page "is accessible" or "complies". Say what was checked and what failed.
- Sentence case everywhere. No exclamation marks.

## Accessibility

Target: WCAG 2.2 AA. See the checklist in `.agents/skills/ui-implementation/SKILL.md` and the report checklist in the same file. The report and results page must pass `tabsure` itself with zero findings.
