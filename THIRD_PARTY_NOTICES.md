# Third-party notices

Licences of the dependencies this repo distributes or uses, added as each lands. The CI `licences` job **checks** (it fails the build on any copyleft or unknown production licence); it does not edit this file.

## Current production dependency

- **commander** — MIT — CLI parsing. https://opensource.org/license/mit

## Development only (never distributed)

- **TypeScript** — Apache-2.0
- **Biome** — MIT and Apache-2.0
- **Vitest** — MIT
- **tsup** — MIT
- **@types/node** — MIT
- **Playwright** — Apache-2.0 — browser automation. https://www.apache.org/licenses/LICENSE-2.0

## Planned, lands with its milestone

- **axe-core / @axe-core/playwright** — MPL-2.0 (M1-03) — the rule engine, used **unmodified** as layer 1. axe-core is ©Deque Systems and contributors, Mozilla Public License 2.0. No axe-core file may be modified in this repository; if one ever is, that file's source must be published under MPL-2.0. https://www.mozilla.org/en-US/MPL/2.0/
- **zod** — MIT (M1-02)
- **yaml** — MIT (M3-01)
- **@modelcontextprotocol/sdk** — MIT (M5-03)
- **Pa11y, Tactual** — LGPL-3.0 / Apache-2.0 (M6) — comparison tools only, run as unmodified external commands from the evaluation scripts, never bundled.
