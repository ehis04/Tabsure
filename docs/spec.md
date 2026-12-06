# Tabsure specification

Tabsure checks whether keyboard and screen reader users can actually finish the important tasks in a web app — signing up, checking out, booking. It drives the running app in a real browser, records what happens at every step, and fails the pull request when a change breaks a journey. Every finding is mapped to WCAG 2.2 and backed by evidence: the step, a screenshot, the focus path and the announcement log.

## 1. The problem

Coding tools now write a large share of new web interfaces. The pages work for a mouse user and often pass a quick scan, but they regularly fail people who navigate by keyboard or screen reader:

- A pop-up opens but focus stays behind it, so a keyboard user is lost.
- A custom date picker traps focus, so the user can't leave it.
- A form error appears on screen but is never announced.
- A "button" is a styled `div` that only responds to a click.
- A sticky header covers the focused element, so the user can't see where they are.

AudioEye's October 2026 study gave five coding tools the same three briefs: all 15 sites failed WCAG Level A, with an average of 55 issues per page, and a third of the issues fully blocked a task. In the companion survey, 81% of developers and business leaders believed their generated code met accessibility standards. Meanwhile the European Accessibility Act has applied since 28 June 2025.

Rule scanners such as axe-core catch a useful share of issues — Deque says about 57% by volume with the baseline rules. What they can't tell you is whether a person who can't use a mouse can actually complete the task. That needs the app to be driven, step by step, the way that person would use it.

## 2. The product

Tabsure is a test runner for accessible user journeys. It runs the real app in a real browser (Playwright, Chromium first) and applies four layers of checks:

1. **Rule baseline.** axe-core, tagged by WCAG 2.2 success criterion. Tabsure doesn't rebuild rules that already exist.
2. **Keyboard walk.** Tabs through each page and records the focus order, elements that can be clicked but not reached by keyboard, focus traps, invisible focus, and focus hidden under sticky content.
3. **Journey replay.** Completes key tasks defined in a small YAML file, finding every control only by its role and accessible name and operating it only with the keyboard, the way a screen reader or keyboard user would. If it can't reach "Add to basket", the journey fails, even if the button looks fine.
4. **State checks.** Focus moves into a dialog when it opens, Escape closes it, and focus returns. Form errors are announced. Status messages reach a live region. Layout still works at 320 CSS pixels wide and at 200% text size. Targets are at least 24×24 px.

It is delivered where developers already work:

- **CLI** (`npx tabsure run`), the core.
- **GitHub Action**, which runs on every pull request, comments with what broke, and fails only on new findings against a committed baseline.
- **MCP server**, so an IDE coding assistant can call Tabsure to check its own fix before saying it is done. The assistant writes the code; Tabsure checks the result.
- **Evidence report**: a dated, self-contained HTML file with a hash manifest that a compliance team can file.

And one research deliverable:

- **Tabsure Bench**: the same briefs given to several coding tools and prompting approaches, with Tabsure (and axe-core alone, for comparison) run on what they build. It shows which tools and which ways of prompting produce interfaces people can actually use.

## 3. Positioning

| Tool | What it does | How Tabsure differs |
|---|---|---|
| axe-core, Pa11y, Lighthouse, IBM Equal Access | Rule checks on a page state | Tabsure uses axe-core as layer 1, then tests journeys and state changes that rules can't see |
| Deque Axe MCP Server (free since Nov 2026) | Lets coding assistants run axe scans and get fix help | Rule checks only on the free plan. Tabsure adds keyboard journeys and state checks, and is open source |
| Deque guided tests, Evinced flow analysis | Paid, enterprise | Tabsure is free, open, and its journeys live in the repo as reviewable code |
| Tactual (Apache-2.0, pre-1.0) | Estimates screen reader navigation cost per target; keyboard probes; CLI, MCP and Action | Tabsure tests task completion of declared journeys as a CI gate, with WCAG-mapped evidence reports and a baseline ratchet. Tactual is a comparison baseline in the evaluation |
| BrowserStack Screen Reader Experience Agent (beta) | A model drives NVDA through a flow described in words | Not repeatable: it decides its own path. Tabsure gives the same answer every time, so it can block a release |
| Guidepup | Drives real VoiceOver and NVDA, plus a virtual screen reader | A library for writing tests by hand. Tabsure may use its virtual screen reader for announcement checks (spike in M3) |
| Asking an IDE assistant to "review accessibility" | Reads code | Reads files, not the running page; not repeatable; the same model that wrote the bug reviews it; only runs when someone asks |

The line to hold: Tabsure's value is checks that give the same answer every time, evidence a company can file, and the benchmark data. Tabsure is not "AI-powered"; where a model helps (suggesting candidate journeys), a person approves the result and it is saved as a fixed script.

The limit, stated up front in the README: automated checks catch a lot but not everything. Real screen reader testing (NVDA, VoiceOver) and feedback from disabled people still matter.

## 4. Users

| User | Need | Where they meet Tabsure |
|---|---|---|
| Front-end developer using a coding tool | Know before merging that the checkout still works by keyboard | GitHub Action comment; MCP server in the IDE |
| Tech lead or QA engineer | A repeatable gate that doesn't flood the team with old issues | Baseline ratchet; JUnit and SARIF output |
| Accessibility or compliance lead | Dated evidence mapped to WCAG 2.2 for audits and EAA statements | HTML evidence report |
| Engineering leader choosing coding tools | Which tools and prompts produce usable interfaces | Tabsure Bench results |

## 5. Scope

### In v1

- CLI with `init`, `check <url>`, `run` (config-driven), `report`, `baseline`, `explain <finding-id>`.
- The four check layers, on Chromium. Desktop viewport plus the 320 px reflow check.
- Journey YAML format with schema, validation and clear error messages.
- Reports: JSON (source of truth), HTML evidence report, SARIF (GitHub code scanning), JUnit, Markdown summary for PR comments.
- Baseline file and "new findings only" gating.
- GitHub Action (composite) and MCP server (stdio).
- Seeded-defect test bed app (`fixtures/`) with a defect catalogue as ground truth.
- Evaluation against axe-core alone, Pa11y, Tactual and the GOV.UK tool audit page.
- Tabsure Bench: at least 4 briefs × at least 3 tools × 3 prompting conditions × 3 repeats.
- npm package `tabsure`, docs in the repo, a public results page on GitHub Pages.

### Stretch (only after v1 exit criteria)

- `tabsure suggest`: crawls the app and proposes candidate journeys as YAML for a person to approve. Heuristic first; model-assisted only behind a flag with the user's own key.
- Firefox and WebKit runs.
- Real screen reader runs through Guidepup (NVDA on a Windows runner) as an optional slow job.
- VS Code extension.

### Non-goals

- Not a hosted platform. No accounts, no servers.
- No claim of WCAG or EAA conformance. Tabsure reports failures it found; passing Tabsure doesn't mean a site is accessible.
- No overlay or auto-fix injected into production sites.
- Not mobile native apps.
- No testing of third-party sites without permission. Real-site examples use the project's own fixtures, the benchmark apps, or public test pages built for this purpose.

## 6. Success

A reviewer can run `npx tabsure run` on the fixture app and see it find the seeded keyboard, focus and announcement defects that axe-core alone misses, with a measured recall and false-positive rate. The same run gives identical findings ten times in a row. The Action blocks a PR that breaks the checkout journey. An IDE assistant calls the MCP server to verify a fix. And the published benchmark shows, with confidence intervals, how interfaces from several coding tools fare on real user journeys, and whether giving the tool a checker in the loop helps.
