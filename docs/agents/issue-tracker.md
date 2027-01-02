# Issue tracker: GitHub

Issues and specs live in GitHub Issues for `BraveHeart-tex/Bloom`.
Use the `gh` CLI from this repository.

## Conventions

- Verify the target before the first issue creation of a session:
  `gh repo view --json nameWithOwner`.
  The expected repository is `BraveHeart-tex/Bloom`.
- Create a non-parent ticket: write the body to a temporary file, then run
  `pnpm issue:create --title "..." --body-file <path> --priority <Urgent|High|Medium|Low>`
  with `--state`, `--category`, `--parent` and `--blocked-by` as needed.
  It lints the body and checks every input and the Project before writing, then sets the
  state label, Project Priority and Status, and the native relations. After a partial failure,
  rerun with the same inputs and `--resume <n>`. See `pnpm issue:create --help`.
- Create a tracking parent: the same command with `--parent-ticket`, which lints the body with
  `pnpm ticket:lint --parent`. Publish a parent with its slices through `pnpm issue:split`
  ([splitting](tickets.md#splitting)). Create an area map issue with `gh issue create`.
- Edit an existing ticket: `pnpm issue:edit <n>` with `--body-file` (plus `--parent-ticket` for a
  parent), `--title`, `--parent`, `--state` or `--comment-file`. It lints the
  body before writing, moves the issue to the new parent, and reads every change back.
- Read an issue and its relations: `pnpm -s issue:context <number>`. Then read the related issues
  that matter in one call: `pnpm -s issue:context --with <n,n>`. One issue only:
  `gh issue view <number> --json number,title,body,labels,comments`.
- List: `gh issue list --state open --json number,title,labels`
  with appropriate label filters.
- Comment: `gh issue comment <number> --body-file <path>`.
- Change the triage state: `pnpm issue:status <number> <label>` makes it the only triage label
  and sets the matching Project Status. Other labels: `gh issue edit <number> --add-label "..."`
  or `--remove-label "..."`.
- Close: post the explanation as a comment, then run
  `gh issue close <number>`.
- Use native sub-issues and issue dependencies when supported by the
  installed CLI and repository. Otherwise, place `Part of #<parent>`
  and `Blocked by: #<number>, #<number>` at the top of child bodies,
  and link children in the parent's task list.
- A ticket is unblocked when every blocker is closed.

## Ticket template

`pnpm ticket:lint <body file>` checks a ticket body; `pnpm issue:create`, `issue:edit` and
`issue:split` run it first. Every body is free of unfilled placeholders such as `{{key}}` or `#A`, and
of `##` followed by a digit, which GitHub does not link. Neither rule reads code fences.
A tracking parent (`pnpm ticket:lint --parent`) needs only the header below and one
`## Acceptance criteria` criterion that its sub-issues are closed. A ticket body has:

- A header before the first section: a line with `**Area:**` and `**Executor:**`, and a
  `**Traceability:**` line.
- The sections `## What to build`, `## Read`, `## Preserve`, `## Acceptance criteria` and
  `## Escalate when`, each once and nonempty. The only other sections are `## Out of scope`,
  `## Verification evidence`, `## Evidence to collect`, `## Gate status`, and for design work
  `## Approved design` and `## Frames` ([design](design.md)).
- `## Read` entries that cite a doc as its path and the exact names of the smallest headings that hold
  the rules, such as `docs/spec/presentation.md` - Selected day in Calendar. An entry names a whole
  file only when the file is short or all of it applies.
- 1-8 acceptance criteria, each a `- [ ]` checkbox. No criterion names a gate bypass, such as
  `--no-verify`, a force push, pushing without `pnpm check:quick` or merging without
  `Merge check`.
- No closing keyword (close, fix or resolve followed by an issue reference).
- A mention of approved frames or concepts names a frame ID (`<n>·<stem>`), and every frame under
  `## Frames` is cited by an acceptance criterion ([citations](design.md#citations)).
- Every frame under `## Frames` has a table row, which fills Account, Session, Connection, URL,
  Data, Action and Known differences with an allowed value
  ([state setup](design.md#state-setup)). A table with a `State setup` column is the old format
  and skips this rule.

## Project Status lifecycle

Every ticket is an item in the [Bloom Project](https://github.com/users/BraveHeart-tex/projects/6)
(Project 6), which holds Status and Priority. Status moves with the work:

| Status      | Set by                                                                |
| ----------- | --------------------------------------------------------------------- |
| Backlog     | `needs-triage` or `needs-info` (`pnpm issue:status`)                  |
| To Do       | `ready-for-agent` or `ready-for-human` (`pnpm issue:status`)          |
| In Progress | `pnpm issue:start`                                                    |
| In Review   | `pnpm pr:evidence`, while the ticket's PR waits                       |
| Done        | closing (closeout or `pnpm issue:finish`), through Item closed        |
| Canceled    | `wontfix` (`pnpm issue:status`)                                       |

Selecting, shaping and closing tickets is in [tickets](tickets.md).

File issues only in this repository, never in the upstream skills repository.

## Pull requests as a triage surface

**PRs as a request surface: no.**

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read the referenced GitHub issue.

## Wayfinding operations

- Map: one issue labelled `wayfinder:map`, containing Notes,
  Decisions-so-far, and Fog.
- Child ticket: a sub-issue of the map, or a linked task-list entry
  with `Part of #<map>` in its body. Label it `wayfinder:<type>`,
  where type is research, prototype, grilling, or task.
- Frontier: inspect open children in map order; choose the first
  with no open blockers and no assignee.
- Claim before working: `gh issue edit <number> --add-assignee @me`.
- Resolve: comment with the answer, close the child, and append
  a concise finding and link to the map's Decisions-so-far.
