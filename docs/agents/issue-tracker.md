# Issue tracker: GitHub

Issues and specs live in GitHub Issues for `BraveHeart-tex/Bloom`.
Use the `gh` CLI from this repository.

## Conventions

- Verify the target before the first issue creation of a session:
  `gh repo view --json nameWithOwner`.
  The expected repository is `BraveHeart-tex/Bloom`.
- Create: `gh issue create --title "..." --body-file <path>`.
  For multiline bodies, write the exact text to a temporary file.
- Read: `gh issue view <number> --json number,title,body,labels,comments`.
- List: `gh issue list --state open --json number,title,labels`
  with appropriate label filters.
- Comment: `gh issue comment <number> --body-file <path>`.
- Apply or remove labels:
  `gh issue edit <number> --add-label "..."` or `--remove-label "..."`.
- Close: post the explanation as a comment, then run
  `gh issue close <number>`.
- Use native sub-issues and issue dependencies when supported by the
  installed CLI and repository. Otherwise, place `Part of #<parent>`
  and `Blocked by: #<number>, #<number>` at the top of child bodies,
  and link children in the parent's task list.
- A ticket is unblocked when every blocker is closed.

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
