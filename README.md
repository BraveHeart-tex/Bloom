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
pnpm verify
```

`pnpm verify` is the single verification entry point, and CI runs exactly it on every pull request and on `main`. In order: frozen install, formatting check, strict type check, type-aware lint, unused file/export/dependency check, production build, Worker bundle check for health-domain code, tests.

Evidence is posted as comments on GitHub issues, never committed; see [evidence](docs/agents/evidence.md).

## Recipes

Deterministic scripts for recurring work. Each prints its usage with `--help`. The agent skills in [.agents/skills](.agents/skills/) (`triage-issue`, `plan-issue-run`, `implement-issue`, and `design-ticket` for designs) run them in order; the workflow is in [tickets](docs/agents/tickets.md) and [verification](docs/agents/verification.md).

| Recipe                                 | Purpose                                                                           |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| `pnpm issue:start <n>`                 | Refuse a closed or blocked issue, set Status In Progress, print the issue as JSON |
| `pnpm issue:create`                    | Lint a ticket body, create the issue with labels, Project fields and relations    |
| `pnpm issue:edit <n>`                  | Lint and change an issue's body, title, parent or triage state, reading it back   |
| `pnpm issue:split <manifest>`          | Publish an approved split: parent and slices, filled-in numbers, resumable        |
| `pnpm issue:status <n> <label>`        | Make a triage label the only one and set its Project Status, or set Status alone  |
| `pnpm issue:finish <n>`                | After a green `verify` run on main, tick criteria, post evidence, close the issue |
| `pnpm ticket:lint [--parent] <file>`   | Check a ticket or tracking-parent body against the template                       |
| `pnpm test:related <files>`            | Run the tests that reach the given files (iteration aid)                          |
| `pnpm lint:changed <base>`             | Lint files changed since a base (iteration aid)                                   |
| `pnpm commit:check <base> <head>`      | Check commit messages against the commit convention                               |
| `pnpm evidence:post <n>`               | Post an evidence entry, optionally linked from a gate record issue                |
| `pnpm bundle:check`                    | Fail when the built API Worker bundles health-domain code (a `pnpm verify` step)  |
| `pnpm verify:seeds`                    | Prove each `pnpm verify` step fails on a seeded violation                         |
| `pnpm pr:evidence`, `pr:evidence-head` | Validate and refresh a PR's evidence, when a PR is requested                      |
| `pnpm pr:wait [pr]`                    | Wait for a PR's checks and print the result, when a PR is requested               |
| `pnpm merge:check`                     | The PR `Merge check` CI job: metadata and exact-head `verify` both succeeded      |
