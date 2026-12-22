# Commit conventions

Every commit lands on `main` as written ([ADR 0008](../adr/0008-direct-push-to-main.md)), so its message follows `type(#n): subject`.

- **Type:** one of `feat fix docs chore style refactor ci test revert perf security`.
- **Scope:** the GitHub issue the work belongs to, as `#n`. Work that belongs to no issue uses the pinned "Repository maintenance" issue, [#84](https://github.com/BraveHeart-tex/Bloom/issues/84).
- **Subject and body:** the inherited conventional rules apply: a nonempty subject without a trailing period, not in sentence, start, Pascal or upper case; a blank line between header and body; header, body and footer lines of at most 100 characters.
- **No trailers or attribution:** no Git trailers (`Co-Authored-By:`, `Signed-off-by:` and the like) and no standalone attribution lines such as `Generated with ...`, emoji-prefixed ones included. Git reads a final paragraph made only of `Key: value` lines as trailers, so reword such a paragraph, for example `See ADR 0008.` instead of `Note: see ADR 0008`.
- **No closing keywords:** keep `Closes #n`, `Fixes #n` and similar out of commit messages and PR descriptions. Issues close through `pnpm issue:finish`, which never closes #84.

[commitlint.config.ts](../../commitlint.config.ts) holds the rules. Validate the exact message before committing:

```sh
printf '%s\n' "$msg" | pnpm exec commitlint
```

## Where it is checked

- **Commit hook (convenience).** `pnpm install` installs a Husky `commit-msg` hook that runs commitlint. It is not the enforcement point: never rely on it and never bypass it with `--no-verify`.
- **CI (enforcement).** The `commit-metadata` workflow runs `pnpm commit:check <before> <after>` on every push to `main` and names each pushed commit that breaks the convention. Merge commits are skipped; the commits they bring in are checked. On a pull request, when the maintainer asks for one, it checks the PR's commits, rejects standalone attribution lines in the description, and checks the title as the squash commit header: commitlint must pass and the title fits in 92 characters, since GitHub appends ` (#<pr>)` and commitlint allows 100. A red check on `main` is fixed forward ([ADR 0008](../adr/0008-direct-push-to-main.md)); history is not rewritten.

Run the same check locally over unpushed commits with `pnpm commit:check origin/main HEAD`.
