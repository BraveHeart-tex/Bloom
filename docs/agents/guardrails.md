# Guardrail changes

A guardrail is a file or setting that decides whether a change passes. `Merge check` cannot
judge an edit to the check itself, so it also needs the maintainer's approval:

- `eslint.config.js` and the rules it loads from `scripts/eslint/`
- `vitest.config.ts`, `playwright.config.ts` and `tsconfig*.json` in every workspace,
  `scripts/lib/test-budget.ts` and `scripts/lib/browser-shards.ts`
- `knip.json`, `commitlint.config.ts`, `outbound.json` and `.prettierignore`
- `.github/workflows/`, `.husky/` and `.mergify.yml`
- `allowBuilds` in `pnpm-workspace.yaml`
- the `scripts` block of the root and every workspace `package.json`, when an existing entry
  changes or is removed, or a `pre*` or `post*` entry is added. Any other new entry and any
  dependency edit are not guardrail changes.
- `scripts/seeds/`
- the checks that `pnpm verify` and CI run, each with its test (`scripts/<check>.ts` and
  `scripts/<check>.test.ts`): `artifact-check`, `browser-median`, `bundle-check`, `commit-check`,
  `deploy-guard`, `links-check`, `merge-check`, `outbound-check`, `test-browser` (which picks
  each browser shard's spec files), `test-queue` (which starts `pnpm test` and
  `pnpm test:browser`), `types-check`, `verify` (the steps of `pnpm verify`), `verify-markdown`,
  `verify-mode` and `verify-seeds`
- the other guardrail tests: `scripts/commitlint.test.ts`, `scripts/dependency-policy.test.ts`,
  `scripts/eslint-boundaries.test.ts`, `scripts/eslint-design-tokens.test.ts`,
  `scripts/eslint-motion-values.test.ts`, `scripts/eslint-no-comments.test.ts` and `scripts/test-budget.test.ts`
- the `main` ruleset (id 30151075), which requires a pull request and `Merge check`, rejects
  deletion and non-fast-forward pushes and requires linear history

Push a commit that touches one of these files like any other. The maintainer reviews its diff on
GitHub and approves the PR's exact head commit with `pnpm pr:approve`
([approval](verification.md#approval-and-merge)), which refuses `--no-review` for a PR that changes a guardrail
file. A new head commit needs a new approval, a rebase included; `pnpm pr:rebase` names each
guardrail file whose patch changed. The commit's message and evidence say why the guardrail changed.

Only a ruleset change is approved in the session, because no PR contains it. Show the maintainer the
`gh api` call and its payload, and make the call only after they approve exactly that. A later edit
to either needs a fresh approval.

The PR also names each such file under `Guardrail changes:` ([format](pr-description.md#guardrail-changes)),
and `commit:check` fails it otherwise. The declaration makes the edit visible; it does not replace
the review, because the check runs the PR's own code. `scripts/commit-check.ts` keeps its own
copy of this list, so change both together.

Run `pnpm verify:seeds --step <step>` after changing that step's command, config, check script or
seed, and a full `pnpm verify:seeds` for O1 evidence before release.
