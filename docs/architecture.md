# Architecture

## 1. Stack

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript 6 (strict), ESM only | Same language as the apps it tests and as Playwright. Pinned to 6.0.3: the TS 7 native compiler ships no compiler API and declaration tooling hasn't caught up (see `docs/decisions.md`) |
| Runtime | Node 26 LTS (support Node 24+) | Current LTS; GitHub Actions runners run node24 |
| Browser automation | Playwright 1.65, Chromium first | Accessibility tree locators, CDP access, stable headless |
| Rule baseline | `@axe-core/playwright` 4.14 (MPL-2.0, unmodified) | The standard rule engine; no need to rebuild rules |
| Schemas | zod 4 + generated JSON Schema | Validates journey YAML and report JSON, gives editor autocomplete |
| CLI | commander 15 | Simple, typed |
| YAML | `yaml` 2.9 | Keeps line numbers for error messages |
| MCP | `@modelcontextprotocol/sdk` 1.32, stdio transport | Works with every IDE assistant that speaks MCP |
| Tests | Vitest 5 (unit), Vitest + Playwright against `fixtures/` (integration) | One runner |
| Build | tsup 9 | Bundles each package |
| Lint and format | Biome 2.6 | One fast tool |
| Package manager | pnpm 12 workspaces | One lockfile, fast installs |
| Fixture app | Vite + React 19, static build | Easy to seed defects; serves from `vite preview` in CI |

Exact versions are recorded in `AGENTS.md` and pinned in the lockfile.

## 2. Repository layout

```
tabsure/
├── packages/
│   ├── core/        engine: browser session, the four check layers, findings, WCAG map
│   ├── journeys/    journey YAML schema, parser, validator (no browser imports)
│   ├── report/      JSON → HTML, SARIF, JUnit, Markdown; baseline diff; hash manifest
│   ├── cli/         `tabsure` command (published package bundles core, journeys, report, mcp)
│   └── mcp/         MCP server exposing Tabsure as tools
├── action.yml       composite GitHub Action (uses the published CLI)
├── fixtures/
│   ├── shop/        seeded-defect test bed app (broken and fixed builds)
│   ├── defects.yaml ground truth: every seeded defect and the finding it must produce
│   └── pages/       small single-purpose pages for unit-level integration tests
├── bench/
│   ├── briefs/      the benchmark briefs (Markdown) and their journeys (YAML)
│   ├── harness/     scripts that run coding tools headless and record provenance
│   ├── apps/        generated apps, one folder per run, untouched after generation
│   ├── results/     committed result JSON per run
│   └── analysis/    statistics and charts (TypeScript; no notebooks)
├── docs/            spec, architecture, journey format, schemas, evaluation, decisions
├── site/            results page for GitHub Pages (static, built from bench/results)
├── STATUS.md
└── AGENTS.md
```

Boundaries:

- `journeys` and `report` never import Playwright. They are pure and fast to test.
- Only `core` talks to the browser. Only `core/src/wcag/map.ts` defines WCAG mappings.
- `cli` and `mcp` are thin: they parse input, call `core`, and format output through `report`.

## 3. The engine (`packages/core`)

### 3.1 Run pipeline

```
config → for each target (page or journey):
  open context (fixed viewport 1280×800, reducedMotion: reduce, locale en-GB, timezone Europe/Dublin)
  → navigate, wait for stable (network idle + no DOM mutations for 500 ms, capped)
  → layer 1 rules → layer 2 keyboard walk → layer 4 page-level state checks
  → (journeys) layer 3 step loop, with layer 4 step-level checks after each step
  → findings[] + evidence[] → normalise → stable IDs → report JSON
```

Each target runs in a fresh browser context. Targets run in parallel up to `--workers` (default: CPU count − 1, max 4).

### 3.2 Findings model

```ts
type Finding = {
  id: string;            // stable: hash(ruleId, wcag, targetId, stepIndex, locatorKey)
  ruleId: string;        // e.g. "walk/unreachable", "state/dialog-focus-not-moved", "axe/color-contrast"
  layer: "rules" | "walk" | "journey" | "state";
  wcag: string[];        // e.g. ["2.1.1"]; empty only when kind = "best-practice"
  kind: "violation" | "best-practice" | "needs-review";
  severity: "blocker" | "serious" | "moderate" | "minor";
  target: { id: string; url: string; journey?: string; step?: number };
  element: { role: string; name: string; locatorKey: string; selector: string };
  message: string;       // what a keyboard or screen reader user experiences
  evidence: EvidenceRef[]; // screenshot, focus path, announcement log, DOM snippet
};
```

- `locatorKey` is role + accessible name + nearest landmark + index among same-name siblings. It survives CSS and class-name changes, which keeps IDs stable across builds.
- `blocker` means a journey can't be completed. Journey failures are always `blocker`.
- `needs-review` covers heuristics that can't be certain (for example a focus order that jumps backwards visually). They never fail CI by default.

### 3.3 Layer 1: rule baseline

Run axe-core with tags `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`. Convert results to `Finding`s with `ruleId = "axe/<id>"`. Don't duplicate an axe rule in Tabsure's own layers; if both would report the same issue on the same element, keep the axe one and link Tabsure's evidence to it.

### 3.4 Layer 2: keyboard walk

1. Build the list of **interactive candidates**: elements with an interactive role in the accessibility tree, plus elements with pointer handlers (CDP `DOMDebugger.getEventListeners` for click, mousedown, pointerdown) or `cursor: pointer`.
2. Focus the body, then press Tab up to `maxTabs` (default 300) times, recording after each press: the focused element (role, name, locatorKey, bounding box), a screenshot crop around it, and the page scroll position. Stop when focus returns to the first element or leaves the document.
3. Detect:
   - **Unreachable** (`walk/unreachable`, 2.1.1): a candidate with pointer handlers that never received focus.
   - **Trap** (`walk/trap`, 2.1.2): focus cycles within a subset that isn't a modal dialog, and Shift+Tab and Escape don't leave it.
   - **Invisible focus** (`walk/focus-not-visible`, 2.4.7): the crop with focus and the crop of the same box after blurring differ by less than a threshold (pixel diff, anti-alias tolerant), and there is no outline or box-shadow change in computed style.
   - **Focus obscured** (`walk/focus-obscured`, 2.4.11): the focused element's box is fully covered by a fixed or sticky element (checked with `elementsFromPoint` on a grid of points in the box).
   - **Order jumps** (`walk/order`, 2.4.3, `needs-review`): focus moves backwards up the page by more than one viewport height and returns, or enters a region and leaves before reaching all its controls.
4. Record the focus path as evidence (ordered list plus an overlay screenshot with numbered markers).

### 3.5 Layer 3: journeys

Format (full spec in `docs/journey-format.md`):

```yaml
version: 1
journeys:
  - name: checkout
    start: /products/123
    steps:
      - activate: { role: button, name: "Add to basket" }
      - expect_announcement: { contains: "added to basket" }
      - activate: { role: link, name: "Basket" }
      - activate: { role: button, name: "Checkout" }
      - expect_focus_in: { role: dialog, name: "Payment" }
      - fill: { role: textbox, name: "Card number", value: "4242 4242 4242 4242" }
      - press: Enter
      - expect_announcement: { contains: "Enter an expiry date" }
      - expect_url: { matches: "/checkout/review" }
```

Step types: `activate`, `fill`, `select`, `check`, `press`, `expect_focus_in`, `expect_focus_on`, `expect_announcement`, `expect_url`, `expect_visible`, `wait_for` (condition only, never a duration).

How a step runs, by keyboard only:

1. Resolve the target by role and accessible name through the accessibility tree (`getByRole`). If no match: `journey/not-found` (the control has no usable name or role, 4.1.2 or 2.5.3).
2. Reach it by pressing Tab (and Shift+Tab) from the current focus, up to `maxTabsPerStep` (default 60). Arrow keys are allowed inside composite widgets (menus, tabs, radio groups, listboxes) as the ARIA Authoring Practices describe. If it can't be reached: `journey/unreachable` (2.1.1).
3. Operate it with the key its role expects: Enter for links, Enter or Space for buttons, Space for checkboxes, typing for text boxes, arrows plus Enter for listboxes. If nothing happens: `journey/not-operable` (2.1.1).
4. Record the number of key presses as the step's **keyboard cost**. It is reported, not judged, in v1.
5. Run step-level state checks (layer 4).

If a step fails, the journey stops and reports one `blocker` with all evidence so far.

### 3.6 Layer 4: state checks

Page-level (run on every target):

- **Reflow** (1.4.10): at 320 CSS px wide, no horizontal scroll on the main content and no content cut off.
- **Text resize** (1.4.4): at 200% text size (CSS zoom on root font size), no clipped text in interactive elements.
- **Target size** (2.5.8): interactive elements at least 24×24 CSS px, or the spacing exception.
- **Reduced motion** (2.3.3, best-practice): animations longer than 5 s still running with `prefers-reduced-motion: reduce`.

Step-level (after each journey step, and on every dialog the walk opens):

- **Dialog focus** (2.4.3): when an element with role `dialog` or `alertdialog` appears, focus moves inside it; Tab stays inside a modal; Escape closes it; focus returns to the opener.
- **Error announced** (4.1.3, 3.3.1): after a submit that shows an error, the error text appears in the announcement log, or focus moves to the field and the error is linked with `aria-describedby` or `aria-errormessage`.
- **Status announced** (4.1.3): text the journey expects (`expect_announcement`) reaches the announcement log.

### 3.7 The announcement log

An approximation of what a screen reader would say, built from three sources:

1. **Focus changes**: the computed role and accessible name (CDP `Accessibility.getPartialAXTree`) of each newly focused element.
2. **Live regions**: an init script installs a `MutationObserver` on `aria-live`, `role=status`, `role=alert` and `role=log` regions and records text additions, honouring `aria-atomic` and `aria-relevant`.
3. **Alerts and dialogs**: insertion of `role=alert` and opening of dialogs.

The log is labelled in every report as **an approximation, not real screen reader output**. M3 includes a spike comparing this with Guidepup's virtual screen reader; if Guidepup's output matches better on the fixture pages, it becomes the source and this stays as a fallback. A screen reader validation step (maintainer issue) checks a sample against NVDA.

### 3.8 Determinism

- Fixed viewport, locale, timezone and `reducedMotion`; CSS transitions and animations disabled by an injected stylesheet (the reduced-motion check runs separately without it).
- Waits only on conditions. A global step timeout (default 10 s) produces `journey/timeout`, never a silent pass.
- Findings sorted by ID before writing; screenshots named by finding ID.
- A **determinism test** in CI runs the fixture app 5 times and asserts identical finding ID sets (10 in the evaluation).

## 4. Reports (`packages/report`)

| Format | Use |
|---|---|
| `tabsure-report.json` | Source of truth. Versioned schema (`schemaVersion`). Contains config hash, tool, browser and axe versions, start and end time, findings, evidence index |
| `tabsure-report.html` | Self-contained evidence report: summary by WCAG criterion and severity, per-journey step timeline with screenshots, focus path overlay, announcement log, and a hash manifest (SHA-256 of every evidence file) at the end |
| `tabsure.sarif` | GitHub code scanning upload (findings as results; location = URL plus locator) |
| `junit.xml` | Any CI system |
| `summary.md` | The PR comment body: new, fixed and unchanged counts, then new findings only |

**Baseline.** `tabsure baseline update` writes `.tabsure/baseline.json` (finding IDs plus a short label). `tabsure run --baseline` fails only on findings not in the baseline, and lists fixed ones. This lets teams adopt Tabsure on an existing app without a wall of red.

**Evidence bundle.** `tabsure report --bundle` writes a zip with the HTML, JSON, screenshots and `MANIFEST.sha256`. The report never contains cookies, headers or values typed into password fields.

## 5. CLI (`packages/cli`)

```
tabsure init                      # writes tabsure.config.yaml and a sample journeys file
tabsure check <url>               # layers 1, 2, 4 on one page; no config needed
tabsure run [--config f] [--baseline] [--format json,html,sarif,junit,md] [--out dir]
tabsure report <report.json> --format html|sarif|junit|md [--bundle]
tabsure baseline update|show
tabsure explain <finding-id>      # what it means, who it affects, the WCAG text, fix direction
tabsure mcp                       # starts the MCP server on stdio
```

Exit codes: 0 no failing findings; 1 failing findings; 2 config or schema error; 3 the app couldn't be reached.

Config (`tabsure.config.yaml`): `baseUrl`, `start` command and `waitOn` URL for local dev servers, `pages[]`, `journeys` file path, `ignore[]` (by rule ID or finding ID, each with a required reason), `failOn` (severity threshold), `workers`, `viewport`.

## 6. GitHub Action (`action.yml`, composite)

Inputs: `config`, `base-url`, `start-command`, `baseline` (default true), `fail-on`, `comment` (default true), `sarif` (default false).

Steps: set up Node 24+; install `tabsure@<pinned version>`; cache and install Chromium with Playwright; start the app if `start-command` is set and wait for it; run; upload the HTML report and bundle as an artifact; post or update one PR comment (identified by a hidden marker) with `summary.md`; optionally upload SARIF. Needs only `pull-requests: write` (and `security-events: write` for SARIF).

The repo's own CI uses the Action on the fixture app, so the Action is tested on every PR.

## 7. MCP server (`packages/mcp`)

| Tool | Input | Output |
|---|---|---|
| `check_page` | `url` | findings summary plus report path |
| `run_journey` | `config?`, `journey` name | pass or fail, the failing step, findings |
| `run_all` | `config?`, `baseline?` | new, fixed and unchanged counts plus new findings |
| `explain_finding` | `id` | explanation, WCAG text, fix direction, evidence paths |
| `verify_fix` | `id`, `url` or `journey` | whether that finding is gone and whether new ones appeared |

Results are short structured JSON plus a one-paragraph text summary, so an assistant can act on them without reading a whole report. The server only reaches URLs on `localhost` or the configured `baseUrl` host unless `--allow-host` is passed.

## 8. Fixture app (`fixtures/shop`)

A small shop (product list, product page, basket, checkout dialog with a form, account sign-up, a date picker for delivery, a cookie banner, a mobile menu). Built twice from the same source with a build flag:

- `broken`: every defect in `fixtures/defects.yaml` switched on.
- `fixed`: every defect switched off. Tabsure must report zero violations here (false-positive check).

Each defect entry: `id`, description, the component, the WCAG criterion, the layer expected to catch it, the expected `ruleId`, and whether axe-core alone is expected to catch it. Target: at least 40 defects across all four layers by M6, including at least 10 that axe-core can't detect.

## 9. Benchmark harness (`bench/`)

- `briefs/`: 4 to 6 product briefs (for example: a shop with checkout, a booking form with a date picker, a sign-up with validation, a dashboard with tabs and a modal, a news site with a mobile menu). Each brief has a matching `journeys.yaml` that defines success in role-and-name terms the brief itself states.
- **Conditions** per tool: `plain` (brief only), `a11y-prompt` (brief plus "meet WCAG 2.2 AA, keyboard and screen reader accessible"), `checker-loop` (brief plus access to the Tabsure MCP server, told to verify before finishing). Optional fourth: `axe-loop` with the axe MCP server.
- `harness/`: one adapter per coding tool that can run headless. Each run starts from an empty template repo, passes the brief, enforces a time and spend cap, and stores the result in `bench/apps/<runId>/` with `provenance.json` (tool, tool version, model if reported, condition, brief hash, start and end time, cost if reported, exit status). Tools that only exist as web builders are run by hand following the same brief, and their exports go through the same intake script.
- Generated code is never edited. If an app doesn't build, that is recorded as a result ("did not build"), not fixed.
- `results/`: one Tabsure report JSON per app plus an axe-only report, committed. `analysis/` computes the statistics in the evaluation plan and writes `site/data/*.json`.

## 10. Security

- The CLI makes no network calls except to the app under test. No telemetry.
- The MCP server binds to stdio only.
- Benchmark keys live in GitHub Actions secrets or the maintainer's local environment. The harness reads them from the environment and the provenance file never stores them.
- Generated benchmark apps are untrusted code: they are built and served inside the CI container only, with no secrets in that job's environment.
