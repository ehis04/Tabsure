# References

Facts and sources behind the spec, with the date each was checked. Re-checked before release (M8).

## Standards and law (checked 5 December 2026)

- WCAG 2.2 (W3C Recommendation): the standard Tabsure maps to. https://www.w3.org/TR/WCAG22/ · Understanding documents: https://www.w3.org/WAI/WCAG22/Understanding/
- WCAG 3.0: still a Working Draft (March 2026). Not used; mentioned in `docs/limitations.md` only. https://www.w3.org/WAI/news/2026-03-03/wcag3
- EN 301 549: harmonised standard used for European Accessibility Act presumption of conformity; its web clauses (9.x) mirror WCAG. Version recorded here when the clause mapping lands (M4).
- WAI-ARIA Authoring Practices: defines the expected keyboard behaviour for composite widgets in the journey runner. https://www.w3.org/WAI/ARIA/apg/
- European Accessibility Act (Directive (EU) 2019/882): applies to many consumer products and services, including e-commerce, since 28 June 2025.
- Ireland: S.I. No. 636/2023; the CCPC is the market surveillance authority for products, sector regulators cover services. Fines up to EUR 5,000 on summary conviction and up to EUR 60,000 on indictment. https://www.dlapiper.com/en/insights/publications/2025/10/navigating-the-irish-accessibility-regulations · https://nda.ie/eaa · https://www.ccpc.ie/business/enforcement/accessibility/ccpc-role-and-responsibilities/
- UK: the Equality Act 2010 and the Public Sector Bodies Accessibility Regulations 2018.
- Tabsure finds failures; it doesn't certify conformance or compliance, and nothing here is legal advice.

## Problem and market (checked 5 December 2026)

- AudioEye study on coding tools and accessibility (13 October 2026, updated 26 October): five tools, three briefs, all 15 sites failed Level A, 306 distinct issues, average 55 per page, 33% fully blocked a task; 81% of surveyed developers and leaders were confident their generated code met standards. https://stacker.com/stories/ai/study-ai-coding-tools-do-not-write-accessible-code
- VentureBeat (presented by AudioEye), "We asked five AI tools to build accessible websites": https://venturebeat.com/ai/we-asked-five-ai-tools-to-build-accessible-websites-all-15-sites-failed
- Deque, "Axe MCP Server now has a free plan" (16 November 2026): free tier runs baseline axe-core rules, about 57% of issues by volume. https://www.deque.com/?p=65643
- Deque, guided testing: https://www.deque.com/blog/intelligent-automation-and-the-new-era-of-guided-testing/
- Tactual (Apache-2.0, pre-1.0): CLI, MCP server and GitHub Action estimating screen reader navigation cost and probing keyboard behaviour. https://github.com/tactual-dev/tactual
- BrowserStack Screen Reader Experience Agent (beta): https://www.browserstack.com/docs/accessibility/screen-reader-launcher/screen-reader-experience-agent
- Guidepup: https://github.com/guidepup/guidepup

## Test beds

- GDS, "What we found when we tested tools on the world's least-accessible webpage" and the audit page itself (142 deliberate failures): https://accessibility.blog.gov.uk/2017/02/24/what-we-found-when-we-tested-tools-on-the-worlds-least-accessible-webpage/ · archived page: https://tnaqa.mirrorweb.com/ukgwa/20260506110838mp_/https://alphagov.github.io/accessibility-tool-audit/
- W3C Before and After Demonstration (BAD): licence checked before any copy is committed; otherwise fetched at test time.

## Platform (checked 5 December 2026)

- GitHub, "Node 20 is no longer available in GitHub Actions" (24 September 2026): https://github.blog/changelog/2026-09-24-node-20-is-no-longer-available-in-github-actions/ — CI runs on node 26.
- npm trusted publishers: https://docs.npmjs.com/trusted-publishers
- Versions from the npm registry, 5 December 2026: playwright 1.65.2, axe-core and @axe-core/playwright 4.14.1, @modelcontextprotocol/sdk 1.32.2, @guidepup/virtual-screen-reader 0.33.0, typescript 7.0.2, vitest 5.1.2, zod 4.6.7, commander 15.1.0, yaml 2.9.1, tsup 9.0.0, @biomejs/biome 2.6.10, pnpm 12.26.0, Node 26.14 LTS.
- `amannn/action-semantic-pull-request` v6 runs on node24 (v5 on node20, no longer available on runners).
