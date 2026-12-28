# PR description rules

The rules most PRs never need. The ones every PR needs are in
[handoff](verification.md#handoff) step 2. `pnpm commit:check` with `--body-file` names the list
that fails and each file it omits, so read only the section for that list.

## Size exception

Tests, docs, the lockfile and generated files do not count. Split an oversized PR; one that
cannot be split carries a `Size exception: <reason>` line.

## Maintenance PRs

A maintenance PR under #84 carries no completion line or Evidence section and ends
`Maintenance under #84, which stays open.`; validate it with
`pnpm pr:evidence --maintenance --title "<title>" --body-file <path>`.

## Removed tests

A PR carries a `Removed tests:` line followed by a list naming, each with a reason, every
`*.test.ts(x)` or `*.spec.ts(x)` file that its diff from the merge base deletes, renames to a
non-test path, or edits or renames so that it declares fewer tests. An entry is
`` - `<path>`: <reason> `` or `- <path> - <reason>`, with the old path of a renamed file; a
maintenance PR puts the list before its closing line. Each `test` or `it` call with a title
and a body counts once, modifiers included, so a `test.each` table is one test whatever its
row count. Merging tests into one table or moving one to another file therefore needs an
entry that says so; a rename or edit that keeps the count needs none. The count misses
removed table rows, and cases passed to a helper such as `expectBlocked`: review catches those.
`commit:check` fails the PR naming each file the list omits, with both counts.

## Guardrail changes

Any PR whose diff from its merge base touches the [guardrail list](guardrails.md) carries
a `Guardrail changes:` line followed by a list naming each such file with a reason, in the same
entry format, one line per entry; a maintenance PR puts it before its closing line. A rename
counts as a delete plus an add, so name each side that is on the list. A deleted guardrail
test needs an entry in both lists. `commit:check` fails the PR naming each file the list omits.

## Migrations

No list excuses a PR that edits, renames or deletes a file `apps/api/migrations/` had at the
merge base: `commit:check` fails it, because a deploy has applied the file. Add a migration instead.
