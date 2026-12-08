# Schemas

Generated JSON Schema files, published for editor autocomplete and external validation. Never edit by hand: `pnpm build:schemas` regenerates `schemas/` from the zod models in `packages/core/src/findings/`, and the drift test in `tests/integration/schemas-drift.test.ts` fails the build when a committed file no longer matches its model.

## report.v1.json

The JSON Schema of `tabsure-report.json` (`runReportSchemaV1` in `packages/core/src/findings/report.ts`).

- `schemaVersion` is the literal `1`; a version bump lands with a migration note in this file and a test that loads the previous version.
- Cross-field rules that JSON Schema cannot express (a `violation` must map to at least one WCAG criterion; a `best-practice` must claim none) are enforced by the zod model at runtime. The JSON Schema is for editors and external tools; the zod schema is the authority.

## journeys.v1.json

The JSON Schema of the journey format (`journeysFileSchema` in
`packages/journeys/src/schema.ts`). Same rules as the report schema: zod is
the authority; the published file serves editors and external tools.

One limitation to know: the per-step payload validation (exactly one key,
per-type target shapes, the press key vocabulary) is enforced by the zod
model's refinement at parse time — JSON Schema cannot express it — so the
published schema's `steps.items` is loosely typed. `docs/journey-format.md`
documents the full format.
