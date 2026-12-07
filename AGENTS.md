# AGENTS.md

This file is the source of truth for coding-agent instructions in this repo.
Update it when conventions change. Don't put agent guidance in tool-specific files.

## Project

Tabsure: a test runner that checks whether keyboard and screen reader users can complete key journeys in a web app, delivered as a CLI, GitHub Action and MCP server, with dated evidence reports mapped to WCAG 2.2.
Stack: TypeScript 6.0.3 (strict, ESM), Node 26 LTS (engines >=24), pnpm 12.26.0 workspaces, Playwright 1.65.2 (Chromium), @axe-core/playwright 4.14.1, zod 4.6.7, commander 15.1.0, yaml 2.9.1, @modelcontextprotocol/sdk 1.32.2, Vitest 5.1.2, tsup 9.0.0, Biome 2.6.10. Fixture app: Vite + React 19.

## How work runs here

Work is autonomous. Decide, record the decision in `docs/decisions.md` (ADR in `docs/adr/` if structural), and continue. Stop only for the items under **Hand over** below, and keep working on anything not blocked.

## Commands

| Task | Command |
|---|---|
| Install | `pnpm install` then `pnpm setup:browsers` (installs Chromium) |
| Build | `pnpm build` |
| Typecheck | `pnpm typecheck` |
| Lint + format | `pnpm lint:fix` |
| Test one file | `pnpm vitest run path/to/file.test.ts` |
| Test one case | `pnpm vitest run -t "name"` |
| Unit suite | `pnpm test` |
| Integration (fixture gate) | `pnpm test:int` (one page: `pnpm test:int -- -t "<page>"`) |
| Serve fixture app | `pnpm fixture:serve broken` · `pnpm fixture:serve fixed` |
| Run the CLI from source | `pnpm tabsure check http://localhost:4173` |
| Self-check the report | `pnpm selfcheck` |

`pnpm selfcheck` lands with the HTML report (M4) — see `docs/decisions.md`. `tabsure check` writes its report to `.tabsure/` (gitignored) unless `--out` says otherwise. The fixture shop is deliberately outside Biome's scope: its seeded defects would fail a11y lint rules that exist to catch exactly them — typecheck and the fixture gate cover it instead.

Use `pnpm typecheck`, not bare `tsc`. Use `pnpm vitest`, not `npx vitest`.

## Project structure

- `packages/core/`: the only package that talks to the browser. Checks live in `src/layers/{rules,walk,journey,state}/`. WCAG mappings only in `src/wcag/map.ts`. See `packages/core/AGENTS.md`.
- `packages/journeys/` and `packages/report/`: pure TypeScript, no Playwright imports.
- `packages/cli/`, `packages/mcp/`: thin wrappers over `core` and `report`.
- `fixtures/shop/`: contains defects **on purpose**. See `fixtures/AGENTS.md`. Ground truth is `fixtures/defects.yaml`.
- `bench/`: benchmark harness and data. Generated apps in `bench/apps/` are never edited. See `bench/AGENTS.md`.
- `schemas/` is GENERATED from zod. Run `pnpm build:schemas`; don't edit by hand.

## Code style

- Follow existing patterns in neighbouring files before inventing new ones.
- TypeScript: no `any`; use `unknown` and narrow it. Named exports only. Validate all external input (YAML, JSON, MCP arguments) with zod.
- No `waitForTimeout` or sleeps. Wait on conditions.
- Journey steps reach and operate controls with key presses only. Locate by role and accessible name only.
- Every violation maps to a WCAG 2.2 success criterion, or is `best-practice` with none claimed.
- Copy never says a page "is accessible" or "complies". It says what was checked and what failed.
- Comments explain *why*, not *what*.

## Testing

- Every behaviour change ships with a test. Bug fixes start with a failing test.
- A new check lands with its seeded defect in `fixtures/` and its entry in `fixtures/defects.yaml`.
- The `fixed` fixture build must produce zero violations. Repeated runs must produce identical finding IDs.
- While iterating, run only the affected test file or fixture page. Before finishing, typecheck, lint, unit and integration must pass.
- Never delete or skip a failing test to make the suite pass.

## Git workflow

1. Default branch is `Development`. Branch from it: `<type>/<short-kebab-desc>`, e.g. `feat/keyboard-walk`, `fix/trap-in-dialog`. Short, no ticket IDs.
2. Commits: Conventional Commits with a past-tense summary, lowercase, no full stop, header of at most 72 characters.
   Types: `feat` `fix` `chore` `refactor` `docs` `test` `perf` `build` `ci` `style` `revert`.
   e.g. `feat: implemented keyboard walk`, `fix: fixed trap detection in modal dialogs`
3. One logical change per commit. Keep messages short and to the point.
4. PRs target `Development`, link their issue (`Closes #<n>`) and use `.github/pull_request_template.md`. The PR title is a past-tense Conventional Commit (it becomes the squash commit).
5. Merge your own PR (`gh pr merge <n> --squash --delete-branch`) when CI is green, `code-review` found nothing blocking, every acceptance criterion is ticked, and the PR is not labelled `needs-human`.
6. Releases: PR from `Development` to `main` titled `chore: released vX.Y.Z`, merged with `gh pr merge <n> --merge` once CI is green, then `gh release create vX.Y.Z --target main`. `main` only receives releases.
7. Never add AI/agent/assistant attribution, co-author trailers, "generated by" lines or session links to commits, PRs, issues, code or docs. Product docs may name AI coding tools only as test subjects, never as authors of this repo.

## Boundaries

**Always:** run lint, typecheck, unit and integration tests before calling a task done · use placeholder data, never real personal data · cite a run ID for every number in docs · update `STATUS.md` at the end of each milestone.

**Allowed without asking:** dependencies that are maintained and MIT/Apache-2.0/BSD/ISC (MPL-2.0 unmodified), with the reason in the PR · report or journey schema changes with a version bump and a test loading the previous version · refactors with no change to fixture findings.

**Hand over (open or update a `needs-human` issue, then work on something else):** anything that costs money beyond the approved benchmark budget · accounts, keys, publishing to npm, the Marketplace or the MCP registry · naming vendors in published results before approval · testing a site the project doesn't own · licence changes · a secret found in the repo.

**Never:** commit secrets or `.env` files · force-push or rewrite shared history · push to `main` or `Development` · skip hooks with `--no-verify` · edit generated files or generated benchmark apps · "fix" a seeded fixture defect · disable a lint rule or test to make it pass · add telemetry.

## When unsure

| Situation | Do this |
|---|---|
| Requirement is ambiguous | Pick the reading that best fits `docs/spec.md`, note it in `docs/decisions.md`, continue |
| Existing code contradicts this file | Follow this file and fix or log the conflict |
| A check is flaky | Treat it as a bug; reproduce with the determinism test; never add a sleep |
| Unsure which WCAG criterion applies | Use the W3C Understanding document; if still unsure, mark `needs-review` and log it |
| Task is bigger than expected | Split it into smaller issues and continue |

## Working efficiently

- Search (`rg`) before opening files, and read only the parts you need. Don't re-read files you've already read.
- For tasks touching 3+ files, write a short plan in the issue first.
- When reporting command output, show only the failures and the relevant lines.

## More detail

- Procedures (skills, in `.agents/skills/`): `create-issue`, `ship-change`, `code-review`, `write-tests`, `ui-implementation`
- Design system (report and results page): `docs/design-system.md`
- Nested guides: `packages/core/AGENTS.md`, `fixtures/AGENTS.md`, `bench/AGENTS.md`
- Architecture and decisions: `docs/architecture.md`, `docs/decisions.md`, `docs/adr/`
- Status: `STATUS.md`
