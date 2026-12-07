# Roadmap

Milestones are ordered by dependency, not by date. Sizes are rough engineering estimates (S ≈ a day of focused work, M ≈ several days, L ≈ one to two weeks), not commitments. Steps that need the maintainer are tracked as `needs-human` issues; work continues on everything they don't block.

## Dependency map

```mermaid
flowchart LR
    M0[M0 Repo and kit] --> M1[M1 Engine core and rule baseline]
    M1 --> M2[M2 Keyboard walk<br/>Gate A]
    M1 --> M3[M3 Journeys and state checks<br/>Gate B]
    M2 --> M4[M4 Reports, baseline, evidence]
    M3 --> M4
    M4 --> M5[M5 GitHub Action and MCP server]
    M4 --> M6[M6 Evaluation<br/>Gate C]
    M5 --> M7[M7 Tabsure Bench<br/>Gate D]
    M6 --> M7
    M7 --> M8[M8 Release v1.0 and write-up]
    M5 --> M8
```

M2 and M3 can run in parallel after M1. The fixture app grows in every milestone: each new check lands with its seeded defects.

## Maintainer steps on the critical path

| Needed for | Maintainer step | Ask for it at |
|---|---|---|
| M0 | Repo exists with `main` and default `Development` (done); repo settings | Day 1 |
| M8 name in package | Name and trademark check | Day 1 (long lead) |
| M7 automated runs | Benchmark budget, API keys, spend caps | Start of M3 |
| M7 web builders | Run the brief in web-only builders | When the briefs are merged |
| M6 Gate C | Screen reader validation sample | When M3 is merged |
| M8 | npm account and trusted publishing; approve vendor naming; approve publishes; optional Marketplace; demo video | Start of M7 |

---

## M0. Repo bootstrap (S)

**Goal:** a clean, enforced repo the rest of the work builds on.

- Workspace scaffold, TypeScript strict, Biome, Vitest, tsup; root scripts.
- CI workflow on PRs into `Development` and `main`.
- Docs: spec, architecture, roadmap, status, decisions, references, limitations; `LICENSE` (MIT); `THIRD_PARTY_NOTICES.md`.
- Labels, milestones, one issue per backlog ticket, one `needs-human` issue per maintainer step.

**Exit:** CI green on `Development`; `pnpm install && pnpm setup:browsers && pnpm test` works from a clean clone; hooks active; all issues created.

## M1. Engine core and rule baseline (M)

- Browser session manager with the determinism settings (architecture section 3.8).
- Findings model, stable IDs, WCAG map (first entries).
- Layer 1: axe-core integration and conversion.
- `tabsure check <url>` writing `tabsure-report.json`.
- Fixture shop v0: product list, product page, basket, with the first 8 seeded defects (half axe-detectable) and the `broken`/`fixed` build flag.
- Fixture gate in CI: `broken` produces exactly the expected findings for implemented layers; `fixed` produces none.

**Exit:** `pnpm tabsure check http://localhost:4173` reports the axe defects in the fixture app; fixture gate green; determinism test (5 runs) green. (`npx tabsure check` works from the first npm release, M8.)

## M2. Keyboard walk (M) → **Gate A**

- Interactive candidate discovery (accessibility tree plus pointer handlers via CDP).
- Tab walk with focus path recording and overlay screenshot.
- Checks: unreachable, trap, focus not visible, focus obscured, order jumps (`needs-review`).
- Fixture defects for each (clickable `div`, date picker trap, `outline: none`, sticky header covering focus, CSS-reordered layout).

**Gate A:** every seeded keyboard defect is found; zero violations on the `fixed` build; at least 4 of the walk defects are ones axe-core misses (shown in the fixture gate output); determinism holds.

## M3. Journeys and state checks (L) → **Gate B**

- `packages/journeys`: schema (zod → JSON Schema), parser with line-numbered errors, `docs/journey-format.md`.
- Journey runner: role-and-name resolution, keyboard-only reach and operate, composite widget keys, keyboard cost per step.
- Announcement log (focus, live regions, alerts and dialogs).
- State checks: dialog focus, error announced, status announced, reflow, text resize, target size, reduced motion.
- Spike: Guidepup virtual screen reader vs Tabsure's log on the fixture pages; ADR with the decision.
- Fixture shop v1: checkout dialog, sign-up form with errors, cookie banner, mobile menu; journeys `checkout`, `sign-up`, `change-delivery-date`.

**Gate B:** all three fixture journeys pass on `fixed` and fail on `broken` at the seeded step with the expected rule; every state defect is found; the journey file errors point to the right line.

## M4. Reports, baseline and evidence (M)

- HTML evidence report (design system filled in; report passes Tabsure itself), SARIF, JUnit, Markdown summary.
- Baseline update and diff; `ignore[]` with required reasons.
- Evidence bundle with SHA-256 manifest; redaction of sensitive fields.
- `tabsure run`, `init`, `report`, `baseline`, `explain`; config schema and docs.
- EN 301 549 clause column where the mapping is one to one.

**Exit:** a full `tabsure run` on the fixture app produces all five formats; SARIF validates against the schema; the self-check job passes; `explain` covers every rule ID.

## M5. GitHub Action and MCP server (M)

- Composite `action.yml`; sticky PR comment; artifacts; SARIF option.
- The repo's CI uses the Action against the fixture app.
- MCP server with the five tools; tests using the SDK's in-memory client; `docs/mcp.md`.
- Example repo layout in `docs/examples/`.

**Exit:** a test PR that breaks the fixture checkout gets a failing check and a comment listing the new blocker; reverting it turns the check green; the MCP `verify_fix` flow works end to end in tests.

## M6. Evaluation (M) → **Gate C**

- Fixture shop reaches at least 40 seeded defects, at least 10 not detectable by axe-core.
- Comparison runs: axe-core alone, Pa11y, Tactual, Lighthouse accessibility audit, and Tabsure, on the fixture app (`broken` and `fixed`), the GOV.UK audit page and W3C BAD.
- Determinism: 10 repeated runs; runtime per page and per journey.
- Announcement validation against the maintainer's screen reader transcripts.
- `docs/evaluation/README.md` generated from committed result files.

**Gate C:** results published in the repo with run IDs; recall and false-positive rate per layer reported with the comparison table; determinism 10/10 identical; announcement agreement reported (whatever it is). If Tabsure doesn't beat axe-core alone on the non-axe defects, stop and fix before M7 (pivot rule in `docs/risks.md`).

## M7. Tabsure Bench (L) → **Gate D**

- Briefs and journeys (4 to 6), reviewed for fairness: each brief names the controls its journeys use.
- Harness adapters for CLI coding tools; intake script for exports from web builders (maintainer step).
- Dry run on one tool, one brief, one condition, inside the budget.
- Full runs (≥ 4 briefs × ≥ 3 tools × 3 conditions × 3 repeats), frozen at tag `bench-v1`.
- Analysis and the results page (`site/`) with anonymised labels until the naming step is approved.
- New real-world defect patterns found in generated apps added to the fixture app.

**Gate D:** every run has provenance and a result file; analysis reproduces from the tag with one command; the write-up includes limitations and the "where a checker in the loop didn't help" section.

## M8. Release v1.0 and write-up (S/M)

- README with the 2-minute pitch, quick start, GIF, honest limits.
- Re-check of versions, legal facts and competitor facts.
- Release PR `Development` → `main`; GitHub Release; npm publish through trusted publishing after the approval step.
- Results page on GitHub Pages; optional Marketplace and MCP registry listings.
- Write-up, demo video script, CV entry draft.

**Exit:** `npx tabsure@1 check <url>` works from npm; `uses: ehis04/tabsure@v1` works in a separate test repo; results page live; `STATUS.md` says done.

## Release cadence before v1.0

Release PRs into `main` at the end of M1 (`v0.1.0`, GitHub Release only), M3 (`v0.2.0`), M4 (`v0.3.0`) and M5 (`v0.4.0`). npm publishing starts at the first release after the npm account and approval steps are done. Until the CLI bundles the workspace packages (#51), releases carry a source archive rather than a packed npm tarball that would still reference workspace dependencies and fail to install.
