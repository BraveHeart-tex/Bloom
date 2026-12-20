# Autonomous merge through draft handoff and declared closeout

Status: accepted, 2026-12-20. Merge-queue product (Mergify or GitHub's native merge queue) is decided in #16 against the repository's actual plan and capabilities.

Agents open every PR to main as a draft. The maintainer marks it ready for review; no approving review is required. A merge queue squash-merges a ready PR once a single required `Merge check` passes on its current head, and `Merge check` fails unless every verification and PR-metadata job succeeded, because GitHub counts a skipped required check as passing. A PR completes an issue by carrying exactly one `Complete Bloom issue: #<n>` line and a nonempty `## Evidence` section; after merge, a closeout workflow ticks that issue's acceptance criteria, records the merged commit and evidence link in one marked comment and closes it, idempotently. This follows the Meddies workflow, which proved routine autonomous integration without repeated permission requests while keeping gates enforced by GitHub rather than by agent instructions.

## Considered options

- **Required approving review on every PR.** Rejected: discovery decided routine approved work integrates autonomously after gates (Q66); the ready-for-review click is the maintainer's control point.
- **Closing keywords (`Closes #n`).** Rejected: GitHub closes the issue but leaves acceptance criteria unticked and records no merged-commit evidence on the issue. Closing keywords stay out of commit messages and PR descriptions.

## Consequences

- No direct-to-main, merge or bypass script exists; the queue is the only merge path.
- Closeout and the `Merge check` aggregator are blocked by #16's protected integration.
