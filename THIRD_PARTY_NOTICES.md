# Third-party notices

Dependencies of the published `tabsure` package and their licences. Updated by the CI `licences` job, which fails on copyleft or unknown licences in production dependencies.

## MPL-2.0 (file-level copyleft; used unmodified)

**axe-core / @axe-core/playwright** — the rule engine used as layer 1, unmodified. axe-core is ©Deque Systems and contributors, licensed under the Mozilla Public License 2.0. No axe-core file is modified in this repository; if one ever is, that file's source must be published under MPL-2.0. https://www.mozilla.org/en-US/MPL/2.0/

## Apache-2.0

**Playwright** — browser automation. https://www.apache.org/licenses/LICENSE-2.0

## MIT

- **commander** — CLI parsing
- **zod** — schema validation
- **yaml** — YAML parsing with line numbers
- **@modelcontextprotocol/sdk** — MCP server SDK
- **Vitest** — test runner (development only)
- **tsup** — build tool (development only)

## Development-only comparison tools (never bundled)

- **Pa11y** — LGPL-3.0: run only as an unmodified external tool from the evaluation scripts.
- **Tactual** — Apache-2.0: run only as an unmodified external tool from the evaluation scripts.
