# Guardrail changes

A guardrail is a file or setting that decides whether a change passes. `Merge check` cannot
judge an edit to the check itself, so the maintainer reviews it in the session too:

- `eslint.config.js` and the rules it loads from `scripts/eslint/`
- `vitest.config.ts`, `playwright.config.ts` and `tsconfig*.json` in every workspace, and
  `scripts/lib/test-budget.ts`
- `knip.json`, `commitlint.config.ts`, `outbound.json` and `.prettierignore`
- `.github/workflows/`, `.husky/` and `.mergify.yml`
- `allowBuilds` in `pnpm-workspace.yaml`
- the `scripts` block of the root and every workspace `package.json`, when an existing entry
  changes or is removed, or a `pre*` or `post*` entry is added. Any other new entry and any
  dependency edit are not guardrail changes.
- `scripts/seeds/`
- the checks that `pnpm verify` and CI run, each with its test (`scripts/<check>.ts` and
  `scripts/<check>.test.ts`): `artifact-check`, `browser-median`, `bundle-check`, `commit-check`,
  `deploy-guard`, `links-check`, `merge-check`, `outbound-check`, `test-queue` (which starts
  `pnpm test` and `pnpm test:browser`), `types-check`, `verify` (the steps of `pnpm verify`),
  `verify-markdown`, `verify-mode`, `verify-seeds` and `verify-tree`
- the other guardrail tests: `scripts/commitlint.test.ts`, `scripts/dependency-policy.test.ts`,
  `scripts/eslint-boundaries.test.ts`, `scripts/eslint-design-tokens.test.ts`,
  `scripts/eslint-no-comments.test.ts` and `scripts/test-budget.test.ts`
- the `main` ruleset (id 30151075), which requires a pull request and `Merge check`, rejects
  deletion and non-fast-forward pushes and requires linear history

Before pushing a commit that touches any of these, show the maintainer its exact diff
(`git show --stat HEAD` and `git show HEAD -- <guardrail paths>`) and push only after they
approve that diff in the session. A ruleset change is shown as the `gh api` call and payload
and made only after the same approval. A later edit to the commit needs a fresh approval, except
that a rebase keeps the approval when it leaves every guardrail file's patch identical, each
measured from its own merge base with `origin/main`. Line numbers and the heading git prints after
them do not count; context lines do. A patch that is gone because its commit landed needs none.
`pnpm pr:rebase` makes this comparison and pushes nothing when a patch changed or is new, until it
is rerun with `--guardrails-approved <sha>` naming the rebased commit whose patches the maintainer
approved. The commit's message and evidence say why the guardrail changed. No local hook stands in for this
review or for the ruleset.

The PR also names each such file under `Guardrail changes:` ([handoff](verification.md#handoff)),
and `commit:check` fails it otherwise. The declaration makes the edit visible; it does not replace
the review, because the check runs the PR's own code. `scripts/commit-check.ts` keeps its own
copy of this list, so change both together. The ruleset is not a file, so only the review covers
it.

Run `pnpm verify:seeds --step <step>` after changing that step's command, config, check script or
seed, and a full `pnpm verify:seeds` for O1 evidence before release.
