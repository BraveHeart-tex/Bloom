# Evidence: GitHub issue comments

Evidence for acceptance criteria and validation gates is posted as a comment on the GitHub issue whose work produced it. It is never written to files in the repository: no evidence ledger, no markdown notes, no committed logs, traces or screenshots.

Evidence means a record of a check that was performed: what ran, where, what was expected, what was observed. Maintained project documents such as `docs/dependencies.md` stay in the repository. An evidence comment links to them at a commit SHA.

## Where to post

- **The issue being worked on.** Post every evidence entry as a comment there, including evidence that a ticket produces for a gate it does not own.
- **The gate record issue.** When the entry counts toward a validation gate, also post a one-line comment on that gate's record issue linking the entry: `<GATE> evidence, item <n>: <comment URL>`.
- **The pull request.** Work lands only through a PR that the merge queue squash-merges ([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)). Its `## Evidence` section names the head commit and links the evidence comments; it does not replace them. On merge, closeout posts one evidence comment on the declared issue naming the PR, the merged commit, the PR's exact-head `verify` run and those links, then closes the issue ([closing](tickets.md#closing)). Work with no PR closes through `pnpm issue:finish`, which records the commit and its `verify` run on `main`, or reuses an existing comment.

Gate record issues:

| Gate | Record issue |
| --- | --- |
| T1 | #65 |
| P1 | #29 possible-start window; #30 estimated ovulation date and fertile-window estimate; #31 estimated cycle phase |
| L1 | #58 |
| B1 | #55 |
| A1 | #57 |
| N1 | #23 |
| N2 | #63 |
| R1 | #64 |
| W1 | #59 |
| U1 | #60 |
| O1 | #66 |

## Posting

Write the comment to a temporary file outside the repository, then post it:

```sh
gh issue comment <number> --body-file <path>
```

`gh` prints the new comment's URL. Use that URL wherever the entry is referenced.

`pnpm evidence:post <issue>` does this for you: it builds the entry below from flags or a filled template file, refuses missing or invalid fields, posts it and prints its URL. With `--gate <G> --item <n>` it also posts the gate record link, and `--corrects <url>` posts a correction. See `pnpm evidence:post --help`. `pnpm verify:seeds` produces the seeded-violation results table for O1.

Entry format:

```markdown
## Evidence: <GATE or "acceptance"> - <short title>

- Date: <YYYY-MM-DD>
- Who: <role or handle>
- Environment: <local | CI | preview | staging | production>; commit <full SHA>
- Device: <model>, iOS <version> (<build>), <installed Home Screen app | Safari>
- Covers: <gate required-evidence item(s) or acceptance criteria>
- Steps: <numbered steps or the exact command>
- Expected: <expected result>
- Observed: <observed result>
- Result: <pass | fail | blocked>
- Artifacts: <CI run links; screenshots attached to this comment>
```

Omit **Device** when no device is involved. Early feasibility results use the heading `## Feasibility (not gate evidence) - <short title>` and never count toward a gate.

Never edit or delete a posted entry. Correct it with a new entry whose first line is `Corrects <comment URL>`.

## Gate status

Each gate record issue carries a `Status:` line and its required-evidence checklist, copied from the [spec gate table](../spec/README.md#validation-gates-engineering-obligations), in its body.

- Every gate starts `unpassed`.
- Tick a checklist item only when entries covering it have result `pass`, and put their comment URLs next to it. An item that lists several checks is covered only when entries cover every listed check.
- A gate is `passed` only when every item is ticked and a reviewer has posted a sign-off comment on the record issue: `Sign-off: <GATE> passed. Signed off by <reviewer role or handle> on <YYYY-MM-DD>; entries <comment URLs>.` Then set `Status: passed`.
- A gate is `failed` when required evidence fails or cannot be obtained. Post the failure as an entry, set `Status: failed`, stop the work the gate blocks and escalate as the spec gate table states.
- Tests written in advance never pass a gate, and a prototype never passes a production gate.

## Content rule

Evidence, comments, attachments and screenshots contain synthetic data only. Never post:

- health records or any real person's cycle, symptom or activity data;
- credentials, session cookies, tokens, destination IDs, backup passwords or keys;
- email addresses other than designated test accounts;
- any other sensitive value.

Redaction is not a substitute, and deleting a comment does not remove it: GitHub keeps edit history and has already sent notifications. If a comment captured a sensitive value, report it, rotate any secret and regenerate the artifact with synthetic data.

Test fixtures follow the same rule; see the [synthetic fixture convention](../../tests/README.md#synthetic-fixture-convention).
