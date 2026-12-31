# Verify modes

`pnpm verify:mode` (`scripts/verify-mode.ts`) picks the `verify` workflow's mode from the
pull request's `git diff --raw` between its merge base and head, and the `Verify mode: <mode>`
job publishes it:

- **Markdown mode** runs only `pnpm install --frozen-lockfile`, `pnpm format:check` and
  `pnpm links:check`, in the `Markdown checks` job. It applies only when every changed file is
  an added or edited regular, non-executable `.md` file under `docs/`, at
  `.agents/skills/<skill>/SKILL.md`, or at the root `README.md`, `GLOSSARY.md` or `AGENTS.md`.
  `docs/dependencies.md` is excluded because `scripts/dependency-policy.test.ts` reads it. `.prettierignore` skips most of
  `docs/`, so the format check covers only the Markdown it does not ignore; `pnpm links:check`
  covers the Markdown under `docs/` and `.agents/` and at the root.
- **Full mode** runs every step of `pnpm verify` for everything else: a rename, copy, delete, type
  or mode change, any other path, an empty or unreadable diff, a git failure, and every run that is
  not a `pull_request`. Every full run splits the browser tests into three shards. A pull
  request, the merge queue's drafts included, splits the steps between
  four jobs that run at the same time: `Full verify (browser 1/3)`, `Full verify (browser 2/3)`
  and `Full verify (browser 3/3)` each run the install and one third of `pnpm test:browser`
  ([split by test time](testing.md#browser-shards)), and `Full verify (non-browser)` runs every
  other step. `Merge check` requires all four.
  Every other run runs the same browser shards first, then `Full verify` runs
  `pnpm verify --job non-browser` and uploads the deploy artifact when requested. A failed or
  skipped shard fails `Full verify` before it builds or uploads anything. Every push to `main`
  therefore verifies all steps once, through the `deploy` workflow's call of `verify.yml`
  ([deployment](../deployment.md#pipeline)).

`pnpm verify:markdown` runs the `Markdown checks` steps locally and records a Markdown pass for the
tree, apart from the full passes of `pnpm verify`. The `pre-push` hook classifies each pushed
commit's diff from its merge base with the local `origin/main` by the same rule as CI, and accepts a
Markdown pass only in Markdown mode. A diff in full mode, or one it cannot classify, such as with no
`origin/main`, needs a full pass. A branch stacked on unmerged code is in full mode.
`scripts/verify-markdown.test.ts` fails when the recipe's steps differ from the job's.

A Markdown file that a build, test or lint step reads leaves the allowlist in the same change
that starts reading it. A check that runs in both modes, such as `pnpm links:check`, is the
exception: Markdown mode runs it too, so the files it reads stay on the allowlist. A seed in
`scripts/seeds/` never finds text in app code (`apps/*/src/`, `apps/web/browser-tests/`,
`packages/` or `tests/`), where ordinary edits would make it stale: it creates a file or appends
to one. The same allowlist decides that a push to `main` skips the dev deploy and that a later
commit does not supersede a deploy (`pnpm deploy:guard`, [ordering and locking](../deployment.md#ordering-and-locking)).
