# Commit conventions

Every pull request lands on `main` as one squash commit headed by its title ([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)), so the title and every branch commit follow `type(#n): subject`.

- **Type:** one of `feat fix docs chore style refactor ci test revert perf security`.
- **Scope:** the GitHub issue the work belongs to, as `#n`. Work that belongs to no issue uses the pinned "Repository maintenance" issue, [#84](https://github.com/BraveHeart-tex/Bloom/issues/84).
- **Subject and body:** the inherited conventional rules apply: a nonempty subject without a trailing period, not in sentence, start, Pascal or upper case; a blank line between header and body; header, body and footer lines of at most 100 characters.
- **No trailers or attribution:** no Git trailers (`Co-Authored-By:`, `Signed-off-by:` and the like) and no standalone attribution lines such as `Generated with ...`, emoji-prefixed ones included. Git reads a final paragraph made only of `Key: value` lines as trailers, so reword such a paragraph, for example `See ADR 0008.` instead of `Note: see ADR 0008`.
- **No closing keywords:** keep `Closes #n`, `Fixes #n` and similar out of commit messages and PR descriptions. Issues close through closeout on merge or `pnpm issue:finish` ([closing](tickets.md#closing)), and neither closes #84.

[commitlint.config.ts](../../commitlint.config.ts) holds the rules. Validate the exact message before committing:

```sh
printf '%s\n' "$msg" | pnpm exec commitlint
```

## Where it is checked

- **Commit hook (convenience).** `pnpm install` installs a Husky `commit-msg` hook that runs commitlint. It is not the enforcement point: never rely on it and never bypass it with `--no-verify`.
- **Push hook (convenience).** The Husky `pre-push` hook refuses a commit whose files have no passing `pnpm verify`, or `pnpm verify:markdown` for a Markdown-only diff ([validation order](verification.md#validation-order)).
- **CI (enforcement).** The `commit-metadata` workflow runs `pnpm commit:check <before> <after>` on every push to `main`, which is each queue merge, and names each commit that breaks the convention. Merge commits are skipped; the commits they bring in are checked. On a pull request it checks the PR's commits, rejects standalone attribution lines in the description, requires its `Removed tests:` section to name each test file the PR deletes, renames away or leaves with fewer tests, its `Added tests:` section to give a tier and a time for each test file the PR adds or leaves with more tests ([rule](testing.md#report-new-tests)) and its `Guardrail changes:` section to name each guardrail file the PR touches ([handoff](verification.md#handoff)), rejects an edit, rename or delete of a merged D1 migration, and checks the title as the squash commit header: commitlint must pass and the title fits in 92 characters, since GitHub appends ` (#<pr>)` and commitlint allows 100. Mergify's own queue draft passes without validation (`--event-file`), since the queued PR's check already ran. A red check on `main` is fixed forward ([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)); history is not rewritten.

Run the same check locally over unpushed commits with `pnpm commit:check origin/main HEAD`.
