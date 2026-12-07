# Status

_Last updated: 2026-12-07, end of M1_

## Needed from you

Nothing blocks M2. When you have a minute, the highest-value maintainer steps are:

- #56 — branch protection and the `release`/`bench` environments (the workflow currently enforces its own discipline; protection makes it structural)
- #57 — confirm the name and check trademarks (long lead; blocks only the npm publish at v1)
- #61 — screen reader validation sessions (feeds the Gate C measure in M6; nothing before that is blocked)

## Done

- M0 Repo bootstrap: kit, workflow scaffold, CI, docs, 54 backlog + 13 maintainer issues (#2–#6; PRs #1, #69–#71)
- M1-01 deterministic browser session and `waitForStable` (#7, PR #72)
- M1-02 findings model, stable ids, WCAG map (full verified 2.2 set), report schema v1 (#8, PR #73)
- M1-03 axe-core rule layer with accessibility-tree enrichment (#9, PR #74)
- M1-04 `tabsure check` command with exit codes 0/1/2/3 (#10, PR #75)
- M1-05 fixture shop with defect flags and the 8-defect catalogue (#11, PR #76)
- M1-06 fixture gate and 5-run determinism test (#12, PR #77)

M1 exit criteria met: `pnpm tabsure check http://localhost:4173` reports the axe defects in the fixture app (exit 1 broken, 0 fixed, all three pages); the fixture gate is green in CI; determinism 5/5 identical.

## Next

- M2-01 discover interactive candidates (#13)
- M2-02 tab walk with focus path evidence (#14)
- M2-03 unreachable controls and focus traps (#15)
- M2-04 invisible and obscured focus (#16)
- M2-05 focus order jumps for review (#17)
- M2-06 Gate A on the fixture shop (#18)

## Blocked

| Issue | Waiting on | What continues meanwhile |
|---|---|---|
| #56 | Branch protection, environments | Merges follow the discipline rules; hooks and CI checks enforce the conventions |
| #57 | Name and trademark check | Working name stays Tabsure; a rename is one PR |
| #61 | Screen reader validation sessions | Announcement log reported as unvalidated until then (M3+) |
| #59 | Benchmark budget and keys | Only M7 automated runs need it; M2–M6 are unaffected |

## Milestones

| Milestone | State | Evidence |
|---|---|---|
| M0 Repo and kit | done | PRs #1, #69–#71; clean clone: install + browsers + test green |
| M1 Engine core and rule baseline | done | PRs #72–#77; fixture gate green in CI (`integration` job); determinism 5/5 |
| M2 Keyboard walk (Gate A) | not started | |
| M3 Journeys and state checks (Gate B) | not started | |
| M4 Reports, baseline, evidence | not started | |
| M5 GitHub Action and MCP server | not started | |
| M6 Evaluation (Gate C) | not started | |
| M7 Tabsure Bench (Gate D) | not started | |
| M8 Release v1.0 | not started | |
