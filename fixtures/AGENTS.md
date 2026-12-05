# fixtures

**This app contains accessibility defects on purpose.** It is the ground truth for Tabsure's tests and evaluation.

- Never "fix" a seeded defect. A defect is switched on or off only by the `VITE_DEFECTS` build flag.
- Every defect has an entry in `defects.yaml`: `id`, `description`, `component`, `wcag`, `layer`, `expectedRule`, `axeDetectable` (true/false), `journeyStep` (if any), `source` (designed, or the benchmark run ID that inspired it).
- The `fixed` build (`VITE_DEFECTS=none`) must produce zero violations. If it doesn't, the bug is in the check or in the fixture, never in the expectation.
- Use invented content only (`customer@example.com`, test card `4242 4242 4242 4242`).
- `pages/` holds minimal single-defect pages and their clean twins for check-level tests.

## Commands

| Task | Command |
|---|---|
| Serve broken build | `pnpm fixture:serve broken` |
| Serve fixed build | `pnpm fixture:serve fixed` |
| Validate defects.yaml | `pnpm fixtures:validate` |
