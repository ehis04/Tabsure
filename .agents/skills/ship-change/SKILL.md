---
name: ship-change
description: Take a change from issue to a review-ready pull request (branch, commits, checks, push, PR, follow-up after review). Use when starting implementation work on an issue, when work is complete and checks pass, or when the user says "open a PR", "ship this" or "push this".
---

# Ship a change

AGENTS.md (Git workflow section) sets the rules for commit and branch format. This skill is the procedure that applies them.

## Phase 1: Start

1. Make sure there's an issue for the work. If there isn't, use the `create-issue` skill first, then note its number `<n>`.
2. Sync the default branch: `git switch Development && git pull --ff-only`
3. Create a branch linked to the issue:
   `gh issue develop <n> --name <type>/<kebab-desc> --checkout`
   (fallback: `git switch -c <type>/<kebab-desc>`)
   The type matches the issue: `feat`, `fix`, `refactor`, `chore`, `docs` or `test`. Example: `feat/network-api`.

## Phase 2: Commit as you go

- Commit at each coherent, working step. Avoid both a single giant commit at the end and a string of "wip" commits.
- Stage deliberately with `git add -p` or named paths. Check `git status` before every commit for `.env` files, build output and large files.
- Run the fast checks (lint/typecheck/tests for the files you touched) before each commit.
- Messages follow AGENTS.md. Add an optional body, wrapped at 72 characters, explaining *why*.

  | Good | Bad |
  |---|---|
  | `fix: refreshed token before expiry instead of after 401` | `fixed stuff` |
  | `feat: implemented retry with backoff in network client` | `feat: Updates.` |
  | `test: covered empty rubric in grading service` | `chore: fixed login bug` (a bug fix is `fix:`) |
  | `feat: implemented keyboard walk` | `feat: implement keyboard walk` (present tense is wrong in this repo) |

## Phase 3: Verify before pushing

1. Run the full checks listed in AGENTS.md (typecheck, lint, unit suite and the integration/fixture suite `pnpm test:int`).
   They must all pass. If a failure is unrelated to your change, stop and report it. Don't fix it on this branch; open an issue for it instead.
2. Self-review with `git diff Development...HEAD`. Remove debug logging, commented-out code and unrelated formatting changes. Turn any TODOs into issues.
3. If `Development` has moved on, run `git fetch && git rebase origin/Development`. Only do this on your own branch, and never rebase a branch someone else is using.

## Phase 4: Open the PR

1. `git push -u origin HEAD`
2. Write the body to `/tmp/pr.md` using `.github/pull_request_template.md`: fill in every section, delete the HTML comments, and remove the Screenshots and Follow-ups sections if they don't apply. Put `Closes #<n>` in the Summary.
   If the template doesn't exist, use these sections: Summary (with `Closes #<n>`) · Changes · How to test · Screenshots (UI only) · Follow-ups.
3. `gh pr create --base Development --title "<past-tense conventional title>" --body-file /tmp/pr.md --assignee @me`
   Add `--draft` if it isn't ready for review yet.
   The PR title **must** be a past-tense Conventional Commit, because squash-merging turns it into the commit message on `Development`.
4. Run the `code-review` skill on the new PR.

## Phase 5: After review

- Address each finding in a new commit. Don't force-push over commits that have already been reviewed; the squash merge will tidy the history.
- Reply to each review comment, saying what you changed or why you didn't.
- Merge into `Development` with `gh pr merge <n> --squash --delete-branch` when all of these hold: CI is green (including the fixture gate); the `code-review` skill ran in a fresh context and left no blocking findings; every acceptance criterion in the linked issue is ticked; the PR is not labelled `needs-human`. A PR labelled `needs-human` waits for the owner's approving review.

## Phase 6: Release

At the end of a milestone that changes shipped behaviour:

1. Open a release PR from `Development` into `main` titled `chore: released vX.Y.Z`, with the changelog section as the body. Merge it with `gh pr merge <n> --merge` (a merge commit, never squash, so `main` and `Development` share history) once CI is green.
2. Then create the tag and GitHub Release: `gh release create vX.Y.Z --target main --notes-file <file>`.
3. Publishing to npm waits for the owner's approval on the `release` environment. Until that approval exists, the GitHub Release carries the packed tarball and nothing goes to npm.

Label a PR `needs-human` when it: changes the licence; changes what the benchmark publishes about a named vendor; adds telemetry or any network call from the CLI; or otherwise touches the hand-over list in AGENTS.md.

## Never

- Push or force-push to `main`, `Development` or any shared branch.
- Skip hooks with `--no-verify`. If the commit-msg or pre-push hook rejects something, fix the message or rename the branch (`git branch -m <type>/<desc>`).
- Add AI/agent attribution, co-author trailers or "generated with" lines to commits, the PR title or the PR body.
- Edit a seeded defect in `fixtures/` or a generated app in `bench/apps/`.
- Commit secrets. If one does get committed, stop, open a `needs-human` issue naming which secret must be rotated (don't print it): rewriting history alone isn't enough.
