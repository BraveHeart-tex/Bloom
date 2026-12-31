# Bloom

Private local-first wellness PWA.

- [Finalized discovery decisions](docs/discovery/README.md)
- [Technical architecture review and specification handoff](docs/architecture/README.md)
- [MVP implementation specification](docs/spec/README.md)
- [Domain glossary](GLOSSARY.md)
- [Architecture decisions](docs/adr/)

## Development

Requires Node.js 26.15.1 and pnpm 12.30.1 (see [dependencies](docs/dependencies.md)).

```sh
pnpm install --frozen-lockfile
pnpm check:quick
```

Before a push, run `pnpm check:quick` and, for a change to the web app, the affected browser spec with `pnpm test:browser <spec>`. CI runs the full suite and gates the merge. Run the full `pnpm verify` locally only when the maintainer asks or CI is down ([validation order](docs/agents/verification.md#validation-order)).

`pnpm verify` is the single full verification entry point, and CI runs all its steps on every push to `main` and every pull request that changes more than Markdown. Both split the browser tests across three concurrent jobs; pull requests run the remaining checks alongside them, while `main` waits for the shards before checking and uploading its deploy artifact. Locally, the steps run in order: frozen install, formatting check, relative Markdown link check, strict type check, type-aware lint, unused file/export/dependency check, production build, Worker bundle check for health-domain code, tests, WebKit browser tests (the first run downloads Playwright's WebKit).

A pull request that only adds or edits regular `.md` files under `docs/` (except `docs/dependencies.md`), at `.agents/skills/<skill>/SKILL.md`, or at the root `README.md`, `GLOSSARY.md` or `AGENTS.md` runs in Markdown mode instead: frozen install, formatting check and relative Markdown link check only. Anything else, a rename or delete included, runs in full ([verify modes](docs/agents/verify-modes.md)).

Evidence is posted as comments on GitHub issues, never committed; see [evidence](docs/agents/evidence.md).

A merge to `main` that changes more than allowlisted Markdown deploys its verified artifact to remote development (`bloom-dev`); a maintainer-approved dispatch promotes that same artifact to production (`bloom-prod`). See [deployment](docs/deployment.md).

## Recipes

Deterministic scripts for recurring work. Each prints its usage with `--help`. The agent skills in [.agents/skills](.agents/skills/) (`triage-issue`, `plan-issue-run`, `implement-issue`, and `design-ticket` then `design-handoff` for designs) run them in order, and `pr-review` reviews a PR for what CI cannot check; the workflow is in [tickets](docs/agents/tickets.md) and [verification](docs/agents/verification.md). Work lands only through a PR that the maintainer approves with `pnpm pr:approve` and the Mergify merge queue squash-merges ([ADR 0010](docs/adr/0010-pr-only-integration-through-a-merge-queue.md)).

| Recipe                                 | Purpose                                                                                     |
| -------------------------------------- | ------------------------------------------------------------------------------------------- |
| `pnpm issue:context <n>`               | Print an issue with brief relations, or chosen issues with `--with <n,n>`; changes nothing  |
| `pnpm issue:start <n>`                 | Refuse a closed or blocked issue, set Status In Progress, print the issue as JSON           |
| `pnpm issue:create`                    | Lint a ticket body, create the issue with labels, Project fields and relations              |
| `pnpm issue:edit <n>`                  | Lint and change an issue's body, title, parent or state, add a comment, read it back        |
| `pnpm issue:split <manifest>`          | Publish an approved split: parent and slices, filled-in numbers, resumable                  |
| `pnpm issue:status <n> <label>`        | Make a triage label the only one and set its Project Status, or set Status alone            |
| `pnpm closeout:pr <pr>`                | Run by the closeout workflow on merge: tick criteria, post evidence, close issue            |
| `pnpm issue:finish <n>`                | Close work with no PR: tick criteria, post or reuse evidence, close issue                   |
| `pnpm ticket:lint [--parent] <file>`   | Check a ticket or tracking-parent body against the template                                 |
| `pnpm test --project <tier>`           | Run one Vitest tier: `app`, `tooling` or `worker` (docs/agents/testing.md)                  |
| `pnpm check:quick`                     | Run the fast checks and related tests for what a branch changed, in one queue turn          |
| `pnpm test:related <files>`            | Run the tests that reach the given files (iteration aid)                                    |
| `pnpm test:browser`                    | Run the browser tests in Playwright WebKit, installing it if missing (verify)               |
| `pnpm test:browser:median`             | Run the browser tests five times; fail on a median over 5 s (a scheduled workflow)          |
| `pnpm test:browser:times <runs>`       | Record each spec file's CI test time, which splits the browser shards                       |
| `pnpm design:check <dir>`              | Render canvas frames in WebKit; fail on cut text, small targets and low contrast            |
| `pnpm design:handoff <n>`              | Write the approval entry and frame tables of a lab design from its `handoff.json`           |
| `pnpm lab`                             | Start the design lab on this machine: frames built from the production components           |
| `pnpm lab:check <n>`                   | Check the lab frames of ticket `<n>`; print only the images worth opening                   |
| `pnpm lab:compare <n>`                 | Compare the lab frames of ticket `<n>` with their approval commit                           |
| `pnpm lab:phone`                       | Build the design lab and serve only that build on the local network, to open on a phone     |
| `pnpm frames:check <n> <dir>`          | Save each canvas frame of build ticket `<n>` beside the built app in the same state         |
| `pnpm frames:outline <dir>`            | Print canvas frames as short text with token names, to read a screen before building it     |
| `pnpm lint:changed <base>`             | Format-check and lint files changed since a base (iteration aid)                            |
| `pnpm commit:check <base> <head>`      | Check commit messages against the commit convention                                         |
| `pnpm evidence:post <n>`               | Post an evidence entry, optionally linked from a gate record issue                          |
| `pnpm bundle:check`                    | Fail when the built API Worker bundles health-domain code (a `pnpm verify` step)            |
| `pnpm artifact:check`                  | Fail when the built artifact has remote scripts, banned SDKs or secrets (verify)            |
| `pnpm outbound:check`                  | Fail when code names a destination outside its runtime allowlist (verify)                   |
| `pnpm links:check`                     | Fail when a relative Markdown link names a missing file or heading (verify, both modes)     |
| `pnpm types`                           | Regenerate the Worker `Env` type in `apps/api/worker-configuration.d.ts`                    |
| `pnpm types:check`                     | Fail when that file differs from a fresh `wrangler types` (verify)                          |
| `pnpm verify:seeds`                    | Prove each `pnpm verify` step fails on a seeded violation                                   |
| `pnpm verify:markdown`                 | Run the Markdown mode checks, as `pnpm check:quick` does for such a diff                    |
| `pnpm verify:mode`                     | Select the CI `verify` mode, Markdown or full, from a pull request's diff                   |
| `pnpm accounts:sql <file> <env>`       | Print the SQL that makes an environment's accounts match the private allowlist              |
| `pnpm deploy:guard`                    | Refuse a deploy superseded on `main` by more than allowlisted Markdown                      |
| `pnpm pr:evidence`, `pr:evidence-head` | Validate a PR's title and evidence before `gh pr create`, refresh before a push             |
| `pnpm pr:context <pr>`                 | Print what a PR review reads: checks, why `verify` is red, files, issue                     |
| `pnpm pr:context <pr> --diff`/`--show` | Print a PR's filtered diff, or files at its head commit, under 12,000 characters a page     |
| `pnpm pr:approve <pr> --head <sha>`    | Set the `Reviewed` status on the reviewed commit, then mark the PR ready or queue it        |
| `pnpm pr:rebase <pr>`                  | Rebase a PR on origin/main in its worktree, quick-check it, refresh evidence, push          |
| `pnpm pr:wait [pr]`                    | Wait for a PR's checks, print the result and why any failed                                 |
| `pnpm ci:failure <pr>`                 | Print why each failed check on a PR failed, with the command that reruns it                 |
| `pnpm merge:check`                     | The PR `Merge check` CI job: metadata and exact-head `verify` in one mode passed            |
| `pnpm worktree <n>`, `--prune-closed`  | Create `.claude/worktrees/issue-<n>` off origin/main; remove landed, closed-issue worktrees |
