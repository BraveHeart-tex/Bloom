# Tickets

How a Bloom issue is selected, shaped, rescoped and closed so an agent can finish it without
guessing. The `triage-issue`, `plan-issue-run`, `implement-issue` and `design-ticket` skills follow these rules;
design tickets and frame citations are in [design](design.md).
Labels are in [triage labels](triage-labels.md); creating, reading and the ticket template are in
the [issue tracker](issue-tracker.md). Product behavior lives in the
[MVP spec](../spec/README.md) and the [ADRs](../adr/): an issue cites and narrows it, never
restates or changes it. A behavior change lands as a spec or ADR edit in the same push.

## Selecting work

Select work in the [Bloom Project](https://github.com/users/BraveHeart-tex/projects/6): an
issue in To Do with label `ready-for-agent` and no open blocker. Blockers decide what is
startable; Priority only orders startable work. Start it with one command:

```sh
pnpm issue:start <n|url>
```

It refuses a closed issue or one with an open blocker, naming the reason. Otherwise it sets
Project Status to In Progress and prints JSON: `issue`, `images` (the body's PNG attachments
saved locally), `parent`, `subIssues`, `blockedBy` and `base`. Ticket commands need the
`project` token scope (`gh auth refresh -s project`).

## Shape

Each ticket is a **tracer bullet**: one narrow, complete path through the layers it touches,
proven at its [cheapest seam](testing.md#cheapest-proof). It fits one fresh context window.
Split a ticket when it holds independently shippable outcomes or more than eight criteria
(`ticket:lint` enforces 1-8). A ticket at that limit is split when it needs another criterion:
never join criteria or move one to another section, such as Preserve, to fit. Split by layer
before feature: domain functions and local commands first, then the Worker boundary, then
screens and journeys, visual polish last. An atomic invariant (one transaction, no partial
state) stays whole in the lowest slice.

- **Criteria:** one outcome per line, each with its proof. An outcome joined to another with a
  semicolon is two criteria. Checks, the push, evidence and closing are the workflow, never
  criteria.
- **Evidence:** each criterion names an existing test, a new test at the cheapest seam, or a
  manual or device check. The assertion is the evidence, not a record of a measurement.
- **Ownership:** every item has exactly one owner ticket, named wherever the item is mentioned.
- **Parents:** a ticket with sub-issues holds the shared rules and the slice list; its only
  criterion is that the sub-issues are closed. Parents are linted with
  `pnpm ticket:lint --parent` and published with their slices through
  [splitting](#splitting).

## Changing scope

Rewrite the description so it states the current scope as a whole, then comment what changed
and why. A hand-off moves the item into the receiving ticket's description in the same change
and comments on both. Write the body with `pnpm issue:edit <n> --body-file <file>` (add
`--parent-ticket` for a parent) and add the comment with `--comment-file <file>`: it lints first,
comments last and reads both back.

For a criterion that will not be finished, first create a follow-up ticket with a single owner
(`pnpm issue:create`), link it, and remove the item here.

## Splitting

Publish an approved split with one command. Bodies are files beside the manifest and name each
other as `{{key}}`; the recipe fills in the issue numbers after creating them:

```sh
pnpm issue:split "$dir/split.json"
```

```json
{
  "parent": { "key": "parent", "number": 91, "body": "parent.md", "state": "ready-for-agent", "parent": 2 },
  "tickets": [
    { "key": "checks", "title": "...", "body": "checks.md", "priority": "Medium", "state": "ready-for-agent", "category": "enhancement" },
    { "key": "switch", "title": "...", "body": "switch.md", "priority": "Medium", "state": "ready-for-agent", "blockedBy": ["checks", 84] }
  ]
}
```

Omit the parent's `number` to create a new parent; it then needs `title` and `priority`.
`blockedBy` takes keys and existing issue numbers. Progress goes to `split.state.json`
beside the manifest: after a failure, fix the cause and rerun the same command.

## Closing

PR work closes on merge
([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)). When the merge queue
squash-merges a PR into `main`, its push runs the `closeout` workflow, which finds the PR merged
as the pushed commit with `pnpm closeout:pr --commit <sha>` from `main`, never the PR's code. A
PR with exactly one `Complete Bloom issue: #<n>` line and a nonempty `## Evidence` section completes issue `n`: closeout ticks its Acceptance criteria,
posts one evidence comment naming the PR, the merged commit, the PR's exact-head `verify` run
that `Merge check` accepted and the PR's Evidence links, closes it as completed and reads each
write back. When that run is being rerun at the merge, closeout waits up to 40 minutes for it. The Project's Item closed workflow sets Done. A PR with no line closes nothing; two
lines, a malformed line or a missing or empty Evidence section fail the run and close nothing.
After a failed run, fix the cause and replay it from the Actions tab (`closeout`, Run workflow,
the PR number) or with `gh workflow run closeout.yml -f pr=<pr>`. A replay finishes without a
duplicate comment.

Work with no PR closes through `pnpm issue:finish`:

```sh
pnpm issue:finish <n> --existing-evidence <comment URL>
pnpm issue:finish <n> --evidence <file> [--commit <sha>]
```

`--existing-evidence` is for work with no commit, such as a design approval. `--evidence` takes
an `evidence:post` template without `Commit` (see `pnpm evidence:post --help`) for a commit on
`main` whose verify is green, such as a merged PR whose closeout cannot run; the recipe adds the
commit and its `verify / Full verify` job, and ignores the deploy's result. A newer merge can cancel
an older commit's in-progress verify: rerun that `deploy` run with `gh run rerun <run>` first. Both paths tick the Acceptance criteria, post or reuse one
evidence comment, close the issue as completed and read each write back, and a re-run after a
partial failure finishes without a duplicate comment. An `--evidence` comment carries the same
commit marker as closeout's, so the two never post twice for one merge. Closing keywords never close an issue
([commits](commits.md)), and the pinned maintenance issue #84 never closes.
