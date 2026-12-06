# Decisions

One line per decision, newest first. Structural decisions also get an ADR in `docs/adr/`.

| Date | Decision | Why | Link |
|---|---|---|---|
| 2026-12-06 | Version pins in `AGENTS.md` for not-yet-installed deps (zod 4.6.7, yaml 2.9.1, MCP SDK 1.32.2, @axe-core/playwright 4.14.1) are registry-verified targets; re-verify each at install time and correct the line if a version turns out not to exist | Pins ahead of use document the target stack; verification happens when each dep lands (zod M1-02, yaml M3-01, MCP M5-03, axe M1-03) | #3 |
| 2026-12-06 | CI runs the PR-title check on `pull_request` (file from the PR head), not `pull_request_target`: the target variant startup-fails deterministically in this repo (every run created, no jobs, no logs, `gh run rerun` says the workflow file may be broken), while the identical content under `pull_request` passes. All PRs come from same-repo branches, so the head-branch execution model is sufficient; revisit only if fork PRs need unapproved checks | Root-caused by bisect: identical workflow content, only the trigger differs | #3 |
| 2026-12-05 | Applied the merge-method settings from the repo-settings step via `gh api` (squash with PR-title commit, merge commits for releases, rebase off, delete-branch-on-merge); branch protection, environments and Pages source stay with the maintainer (issue updated) | The squash-merge git convention is enforced by the hooks and needed for every merge; the rest genuinely needs admin judgement | #56 |
| 2026-12-05 | TypeScript pinned to 6.0.3 instead of the planned 7.0.2: the TS 7 native compiler ships no compiler API, and tsup 9 (latest) cannot bundle declarations against it (the `@typescript/typescript6` compat shim fails inside tsup's own config parsing). 6.x is the current API-complete release; revisit when declaration tooling catches up | The plan's version pin was optimistic; build tooling is a hard dependency | #3 |
| 2026-12-05 | Dev environment runs Node 26.3.0 (installed via nvm); CI uses node 26; engines stay `>=24` | 26.x LTS satisfies the plan; the patch difference doesn't affect the engine | |
| 2026-12-05 | CI action majors: checkout@v7, setup-node@v7, cache@v6, pnpm/action-setup@v6 (starter draft had older majors) | Latest majors as of M0; the draft said to confirm | #4 |
| 2026-12-05 | `pnpm selfcheck` lands in M4 with the HTML report; `pnpm fixture:serve` lands with the fixture shop (M1); neither exists as a non-working stub first | A script that always fails is worse than a documented gap; the commands table rows stay as the target state | #3 |
| 2026-12-05 | The PR-title check was expected to miss the very first PR (`pull_request_target` reads the workflow from the base branch); superseded the next day by the `pull_request` trigger, which reads from the PR head | Historical note; see the 2026-12-06 trigger decision | #2 |
| 2026-12-05 | Design tokens for the report and results page chosen, with contrast ratios recorded in `docs/design-system.md`; `#D9DCE3` borders restricted to decorative use, controls use `#6E7686` (≥3:1 non-text contrast) | The kit forbids unfilled placeholders; WCAG 1.4.11 needs control borders distinguishable | #2 |
| 2026-12-05 | Repo creation (maintainer step 1) recorded as already complete: the repo exists with `main` and `Development` as the default branch | Nothing to ask for; the settings step (issue #56) covers the rest | #56 |
| 2026-12-05 | LICENCE holder is "ehis04" | Username rather than a guessed legal name; the licence approval step can change it | #68 |
| 2026-12-05 | Default branch is `Development`; `main` only receives releases through merge-commit release PRs | Keeps `main` equal to what was released | |
| 2026-12-05 | Licence MIT | Permissive; matches dependencies | |
| 2026-12-05 | Chromium only for v1 | Accessibility tree and CDP access; Firefox and WebKit are stretch | |
| 2026-12-05 | axe-core as the rule layer, unmodified | Don't rebuild existing rules; keeps MPL obligations simple | |
