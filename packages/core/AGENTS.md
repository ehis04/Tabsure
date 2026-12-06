# packages/core

The engine. The only package that imports Playwright.

## Layering

- `src/session/`: browser and context set-up, determinism settings, `waitForStable()`.
- `src/layers/rules/`: axe-core wrapper and conversion. Never re-implement an axe rule.
- `src/layers/walk/`: candidate discovery, tab walk, walk checks.
- `src/layers/journey/`: step runner. Reaches and operates by keyboard only; locates by role and accessible name only.
- `src/layers/state/`: dialog, error, status, reflow, resize, target size, motion checks; the announcement log.
- `src/findings/`: `Finding` type, stable IDs, `locatorKey`. `src/wcag/map.ts`: the only place WCAG mappings live.

Layers return `Finding[]` and evidence; they never write files. Writing happens in `packages/report`.

## Adding a check

1. Pick a rule ID `<layer>/<kebab-name>` and add it to `src/wcag/map.ts` (SC, or `best-practice`).
2. Add a minimal page in `fixtures/pages/` showing the defect, and a clean twin page.
3. Write the integration test against both pages first.
4. Implement the check. Add `explain` text in `src/explain/<rule>.md` (what the user experiences, who it affects, fix direction).
5. Seed the defect in `fixtures/shop` and add it to `fixtures/defects.yaml`.

## Determinism rules

- No `waitForTimeout`, no `setTimeout` waits. Conditions only, with the global step timeout.
- No randomness. Sort findings by ID. IDs never include timestamps, run order or generated class names.
- Screenshots: fixed viewport and device scale factor 1; animations off except in the motion check.

## Commands

| Task             | Command                         |
| ---------------- | ------------------------------- |
| Unit tests       | `pnpm vitest run packages/core` |
| One fixture page | `pnpm test:int -- -t "<page>"`  |
