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
  criterion is that the sub-issues are closed. Parents are created with `gh issue create` and
  are not linted.

## Changing scope

Rewrite the description so it states the current scope as a whole, then comment what changed
and why. A hand-off moves the item into the receiving ticket's description in the same change
and comments on both. Check every non-parent body with `pnpm ticket:lint <file>` before
`gh issue edit <n> --body-file <file>`, then read it back.

For a criterion that will not be finished, first create a follow-up ticket with a single owner
(`pnpm issue:create`), link it, and remove the item here.

## Closing

An issue closes only through `pnpm issue:finish` once its work is on `main` and the pushed
commit's `verify` run is green ([ADR 0008](../adr/0008-direct-push-to-main.md)):

```sh
pnpm issue:finish <n> --evidence <file> [--commit <sha>]
pnpm issue:finish <n> --existing-evidence <comment URL>
```

`--evidence` takes an `evidence:post` template without `Commit` (see
`pnpm evidence:post --help`); the recipe adds the commit and its `verify` run. It ticks the
Acceptance criteria, posts or reuses one evidence comment, closes the issue as completed and
reads each write back; the Project's Item closed workflow sets Done. A re-run after a partial
failure finishes without a duplicate comment. `--existing-evidence` is for work with no
commit, such as a design approval. Closing keywords never close an issue
([commits](commits.md)), and the pinned maintenance issue #84 never closes.
