# bench

The benchmark of interfaces built by coding tools. Its credibility depends on these rules.

- `PROTOCOL.md` is written and merged before any run, then frozen. Changes after the first full run need a dated amendment section explaining why.
- Generated apps in `apps/<runId>/` are never edited, formatted or fixed. A build failure is a result.
- Every run has `provenance.json` (tool, version, model if reported, condition, brief hash, timestamps, cost, exit status, harness commit). No keys, ever.
- Same briefs, journeys, caps and repeats for every tool and condition.
- Spend: respect `config.yaml` caps. Stop and open a `needs-human` issue at 80% of the total budget.
- Generated code is untrusted: build and serve it only in the CI job with no secrets. Never run it on a personal machine.
- Results that name tools stay anonymised (Tool A, B, C) on anything published until the approval step is closed.
- Analysis runs only from the frozen tag (`bench-v1`) and reproduces with `pnpm bench:analyse`.

Product docs here may name coding tools as the things being tested. They never describe this repo as built by one.
