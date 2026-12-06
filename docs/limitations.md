# Limitations

What Tabsure can and cannot tell you, stated plainly. These limits appear in the README, the report and the benchmark write-up.

## Automated checks are not the whole picture

Tabsure catches a specific, important class of failures: the ones that stop keyboard and screen reader users completing a journey. It does not replace:

- **Real screen reader testing.** The announcement log is an approximation built from focus changes, live regions, alerts and dialogs. It is labelled as an approximation in every report. It is validated against NVDA transcripts in the evaluation, and whatever the agreement rate turns out to be, it is reported.
- **Feedback from disabled people.** Usability goes beyond operability; only testing with real people shows it.
- **Content checks.** Reading level, plain language, meaningful link text in context and similar criteria are outside the automated layers.

## Chromium only, in v1

Results describe Chromium behaviour. Firefox and WebKit can differ (focus behaviour, announcement heuristics) and are stretch goals after v1.

## Heuristics are labelled

Checks that can't be certain (focus visibility by pixel diff, focus order jumps) are marked `needs-review` or `best-practice` and never fail CI by default. Thresholds are documented with the check they belong to.

## Not a conformance claim

Tabsure reports the failures it found, mapped to WCAG 2.2 success criteria. Passing Tabsure means exactly that: those checks passed on those pages, on that build, in Chromium. It is not a WCAG or EN 301 549 conformance statement, not an EAA compliance statement, and not legal advice. A dated evidence report supports an audit; it doesn't replace one.

## WCAG 3 is not used

WCAG 3.0 is still a Working Draft (March 2026). Tabsure maps to WCAG 2.2 only.

## The benchmark inherits these limits

Tabsure Bench measures what Tabsure measures: journey completion by keyboard, plus rule and state findings. It is a dated snapshot of specific tool versions under specific briefs and prompts, with confidence intervals and every run included. It doesn't rank "quality" beyond that, and results naming tools are published only after the maintainer has checked each provider's terms.
