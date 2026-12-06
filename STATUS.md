# Status

_Last updated: 2026-12-05, end of M0_

## Needed from you

Nothing blocks M1. When you have a minute, the highest-value maintainer steps are:

- #56 — repo settings and branch protection (makes the merge rules enforced rather than trusted)
- #57 — confirm the name and check trademarks (long lead; blocks only the npm publish at v1)

## Done

- M0-01 agent setup, hooks, templates (#2, PR #1)
- M0-02 pnpm workspace, TypeScript, Biome, Vitest, tsup (#3, PR #69)
- M0-03 CI workflow with browser cache and licence check (#4, PR #70)
- M0-04 spec, architecture, roadmap, status, decisions log, licence and notices (#5, this PR)
- M0-05 backlog and maintainer-step issues created (#6): 44 backlog issues (#2–#55), 13 maintainer steps (#56–#68)

## Next

- M1-01 browser session with deterministic settings (#7)
- M1-02 findings model, stable IDs, WCAG map (#8)
- M1-03 axe-core rule layer (#9)
- M1-04 `tabsure check` command (#10)
- M1-05 fixture shop with defect flags (#11)
- M1-06 fixture gate and determinism test (#12)

## Blocked

| Issue | Waiting on | What continues meanwhile |
|---|---|---|
| #56 | Repo settings and branch protection | Merging works without it; the rules are followed by discipline until protection exists |
| #57 | Name and trademark check | Working name stays Tabsure; a rename is one PR |
| #61 | Screen reader validation sessions | Announcement log reported as unvalidated until then |
| #59 | Benchmark budget and keys | Only M7 automated runs need it; M0–M6 are unaffected |

## Milestones

| Milestone | State | Evidence |
|---|---|---|
| M0 Repo and kit | done | PRs #1, #69, #70 and this PR; CI green on `Development`; `pnpm install && pnpm setup:browsers && pnpm test` works from a clean clone |
| M1 Engine core and rule baseline | not started | |
| M2 Keyboard walk (Gate A) | not started | |
| M3 Journeys and state checks (Gate B) | not started | |
| M4 Reports, baseline, evidence | not started | |
| M5 GitHub Action and MCP server | not started | |
| M6 Evaluation (Gate C) | not started | |
| M7 Tabsure Bench (Gate D) | not started | |
| M8 Release v1.0 | not started | |
