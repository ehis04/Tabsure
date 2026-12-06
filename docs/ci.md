# CI

The checks below are the ones branch protection should require on `Development` and `main` (see the repo-settings maintainer step). They come from `.github/workflows/ci.yml` and `.github/workflows/pr-title.yml`.

## Required checks

| Check name | What it proves | Workflow |
|---|---|---|
| `check` | Typecheck, lint and unit tests pass | CI |
| `integration` | The build works and the browser integration suite (fixture gate, determinism) passes | CI |
| `licences` | No copyleft or unknown licence in production dependencies | CI |
| `conventional-title` | The PR title is a Conventional Commit, so the squash commit on `Development` is well formed | PR title |

## Commands behind the jobs

| Job | Commands |
|---|---|
| `check` | `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test` |
| `integration` | `pnpm install --frozen-lockfile`, `pnpm setup:browsers`, `pnpm build`, `pnpm test:int` |
| `licences` | `pnpm install --frozen-lockfile`, `pnpm licenses list --prod --json`, `node scripts/check-licences.mjs` |

A `self-check` job (Tabsure runs on its own HTML report) joins the `integration` job in M4, when the report exists.

## Notes for the maintainer settings step

- Require a pull request before merging on `Development` and `main`.
- Require the four checks above. No required human review on `Development`: merges there are automated once checks pass.
- The `release` environment (npm publish approval) and `bench` environment (benchmark keys) are described in the maintainer-step issues.
