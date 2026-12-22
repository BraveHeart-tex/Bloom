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
proven at its [cheapest seam](../../AGENTS.md#cheapest-proof). It fits one fresh context window.
Split a ticket when it holds independently shippable outcomes or more than eight criteria
(`ticket:lint` enforces 1-8). Split by layer before feature: domain functions and local
commands first, then the Worker boundary, then screens and journeys, visual polish last. An
atomic invariant (one transaction, no partial state) stays whole in the lowest slice.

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
`--parent-ticket` for a parent): it lints first and reads the body back.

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

An issue closes only through `pnpm issue:finish` once the merge queue has squash-merged its PR
into `main` and the merged commit's `verify` run is green
([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)). A newer merge cancels an
older commit's in-progress run: rerun it with `gh run rerun <run>` first. Closeout on merge
([#95](https://github.com/BraveHeart-tex/Bloom/issues/95)) will close PR work from the PR's
`Complete Bloom issue: #<n>` line, citing the PR's exact-head `verify` run.

```sh
pnpm issue:finish <n> --evidence <file> [--commit <sha>]
pnpm issue:finish <n> --existing-evidence <comment URL>
```

`--evidence` takes an `evidence:post` template without `Commit` (see
`pnpm evidence:post --help`); the recipe adds the merged commit and its `verify` run. It ticks the
Acceptance criteria, posts or reuses one evidence comment, closes the issue as completed and
reads each write back; the Project's Item closed workflow sets Done. A re-run after a partial
failure finishes without a duplicate comment. `--existing-evidence` is for work with no
commit, such as a design approval. Closing keywords never close an issue
([commits](commits.md)), and the pinned maintenance issue #84 never closes.
