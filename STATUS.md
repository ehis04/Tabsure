# Status

_Last updated: 2026-12-08, end of M2_

## Needed from you

Nothing blocks M3. When you have a minute, the highest-value maintainer steps are:

- #56 — branch protection and the `release`/`bench` environments (the workflow currently enforces its own discipline; protection makes it structural)
- #57 — confirm the name and check trademarks (long lead; blocks only the npm publish at v1)
- #61 — screen reader validation sessions (feeds the Gate C measure in M6; M3 builds the announcement log it validates)

## Done

- M0 Repo bootstrap: kit, workflow scaffold, CI, docs, 54 backlog + 13 maintainer issues (#2–#6; PRs #1, #69–#71)
- M1 Engine core and rule baseline: session, findings model, WCAG map, axe layer, `tabsure check`, fixture shop, fixture gate (#7–#12; PRs #72–#77, released as v0.1.0)
- M2-01 interactive candidate discovery: AX roles + pointer listeners + cursor styling, delegation marking (#13, PR #80)
- M2-02 tab walk with page-anchored focus path and numbered overlay evidence (#14, PR #81)
- M2-03 unreachable controls (2.1.1) and focus traps (2.1.2), composite-aware reachability (#15, PR #82)
- M2-04 invisible focus (2.4.7, screenshot-pair confirmed, explicit caret policy) and obscured focus (2.4.11, both walk directions) (#16, PR #83)
- M2-05 focus order jumps (2.4.3, needs-review, jump + climb signals) (#17, PR #84)
- M2-06 Gate A proven: 5 walk defects axe-core alone cannot detect, shown in the gate output (#18, PR #85)

M2 exit criteria met: every seeded keyboard defect is found on the broken build, zero on the fixed build, and the ≥4 axe-blind comparison prints in the fixture gate output with determinism 5/5 green in CI.

## Next

- M3-01 journey schema and parser with line-numbered errors (#19)
- M3-02 role-and-name target resolution (#20)
- M3-03 keyboard-only runner (#21)
- M3-04 announcement log (#22)
- M3-05 dialog, error and status checks (#23)
- M3-06 reflow, text resize, target size, motion (#24)
- M3-07 Guidepup virtual screen reader spike + ADR (#25)
- M3-08 checkout, sign-up and delivery date journeys (#26, Gate B)

## Blocked

| Issue | Waiting on | What continues meanwhile |
|---|---|---|
| #56 | Branch protection, environments | Merges follow the discipline rules; hooks and CI checks enforce the conventions |
| #57 | Name and trademark check | Working name stays Tabsure; a rename is one PR |
| #61 | Screen reader validation sessions | Announcement log reported as unvalidated until then (M6 measures agreement) |
| #59 | Benchmark budget and keys | Only M7 automated runs need it; M3–M6 are unaffected |

## Milestones

| Milestone | State | Evidence |
|---|---|---|
| M0 Repo and kit | done | PRs #1, #69–#71; clean clone: install + browsers + test green |
| M1 Engine core and rule baseline | done | PRs #72–#78; released v0.1.0 |
| M2 Keyboard walk | done | PRs #80–#85; Gate A in the fixture gate output; determinism 5/5 |
| M3 Journeys and state checks (Gate B) | not started | |
| M4 Reports, baseline, evidence | not started | |
| M5 GitHub Action and MCP server | not started | |
| M6 Evaluation (Gate C) | not started | |
| M7 Tabsure Bench (Gate D) | not started | |
| M8 Release v1.0 | not started | |
