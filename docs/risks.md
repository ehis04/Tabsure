# Risks

Risks, mitigations, and the pivot rules that decide when to stop and change course.

| # | Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|---|
| R1 | Existing tools close the gap (Tactual matures; Deque or BrowserStack add free journey testing) | Medium | High (positioning) | Position on declared journeys as a CI gate, evidence reports and the benchmark; use Tactual as a comparison and say where it's better; re-check the market before release | Maintainer step at M8 |
| R2 | Flaky results (timing, animations, lazy loading) make CI untrustworthy | High | High | Determinism rules in the architecture doc; condition-based waits only; determinism test in CI from M1; any non-determinism is a bug | Repo |
| R3 | Too many false positives from heuristics (focus visibility, order) | Medium | High | Fixed build must be clean; `needs-review` kind for heuristics; thresholds documented and tuned only on `fixtures/pages`, measured on the shop | Repo |
| R4 | The announcement log is mistaken for real screen reader output | Medium | Medium | Labelled as an approximation everywhere; screen reader validation (maintainer step); Guidepup spike in M3 | Repo |
| R5 | Keyboard-only operation of custom widgets is ambiguous (what keys should a combobox take?) | High | Medium | Follow ARIA Authoring Practices; document per role; report "not operable with expected keys" with the keys tried | Repo |
| R6 | Benchmark costs run over | Medium | Medium | Dry run first; per-run spend and time caps; total budget set by the maintainer; stop and report at 80% of budget | Maintainer + repo |
| R7 | Benchmark seen as unfair or breaks a provider's terms | Medium | High (reputation) | Protocol written before runs; same briefs and caps; repeats; anonymised until the naming approval; limits section; dated snapshot wording | Maintainer + repo |
| R8 | Generated benchmark code is malicious or leaks secrets | Low | High | Build and serve in a job with no secrets; no network beyond the package registry during build; never run generated code outside CI | Repo |
| R9 | Coding tools change fast, so results date quickly | High | Low | Record versions and dates; make the harness re-runnable; present results as a snapshot | Repo |
| R10 | Licence issues (axe-core MPL, Pa11y LGPL, benchmark outputs) | Low | Medium | Licence rules in the notices file; licence check in CI; outputs stored per terms | Repo |
| R11 | Overclaiming conformance or legal compliance | Low | High | Review point: no conformance claims; README limits section; "not legal advice" | Repo |
| R12 | Maintainer bandwidth | High | Medium | Maintainer steps batched and mostly optional for building; defaults when a step stays open; at most two active branches | Maintainer |
| R13 | Scope creep into a hosted platform or VS Code extension | Medium | Medium | Non-goals in the spec; stretch only after v1 exit | Repo |
| R14 | Chromium-only results miss Safari or Firefox behaviour | Medium | Low | State it in limits; Firefox and WebKit as stretch | Repo |

## Pivot and stop rules

- **After Gate C:** if Tabsure's recall on non-axe defects is not clearly above axe-core alone (that is, it doesn't find most of the seeded defects designed to be outside axe's reach), stop feature work and fix the layers before starting the benchmark. A benchmark on a weak tool proves nothing.
- **If determinism can't reach 10/10** on the fixture app after two focused attempts, narrow the failing check to `needs-review` and record why, rather than ship a flaky gate.
- **If benchmark budget isn't approved** by the time M6 ends, run the benchmark on hand-built reference apps and web-builder exports only, and say so in the write-up.
- **If a competitor releases the same thing free** before M7, keep the benchmark (it stands alone) and reposition the tool as the open, journey-first option with evidence reports, recording the change in `docs/decisions.md`.
