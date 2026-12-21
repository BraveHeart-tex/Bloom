# Dependencies

Every direct dependency, its workspace and its purpose. Versions are pinned exactly in the `catalog` of [pnpm-workspace.yaml](../pnpm-workspace.yaml). A new dependency needs a row here and review in the change that adds it.

## Toolchain

| Tool    | Version | Pinned in                                   | Enforcement                                                                             |
| ------- | ------- | ------------------------------------------- | --------------------------------------------------------------------------------------- |
| Node.js | 26.15.1 | `.node-version`, `engines.node`             | `engineStrict` fails `pnpm install`, the first `pnpm verify` step, on any other version |
| pnpm    | 12.30.1 | `packageManager`, `engines.pnpm`            | `pmOnFail: error` fails any other pnpm before it runs; `engineStrict` backs it up       |
| Actions | SHA     | [.github/workflows/](../.github/workflows/) | Each action is pinned to a full commit SHA with its release tag noted                   |

## Packages

| Package                            | Workspace                          | Purpose                                                                                                     |
| ---------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `react`, `react-dom`               | `@bloom/web`                       | UI runtime (architecture stack: React)                                                                      |
| `vite`                             | `@bloom/web`                       | Web build and dev server (architecture stack: Vite)                                                         |
| `@vitejs/plugin-react`             | `@bloom/web`                       | JSX transform for Vite                                                                                      |
| `@types/react`, `@types/react-dom` | `@bloom/web`                       | React type definitions                                                                                      |
| `@types/node`                      | root, `@bloom/web`, `@bloom/tests` | Node type definitions for config files and tests                                                            |
| `wrangler`                         | `@bloom/api`, `@bloom/tests`       | Worker build (`deploy --dry-run`) and local Worker test harness (architecture stack: Workers Static Assets) |
| `@cloudflare/workers-types`        | `@bloom/api`                       | Workers runtime type definitions                                                                            |
| `typescript`                       | root                               | Strict type check (`tsc --build`)                                                                           |
| `eslint`, `@eslint/js`             | root                               | Lint                                                                                                        |
| `typescript-eslint`                | root                               | Type-aware lint rules                                                                                       |
| `prettier`                         | root                               | Formatting check                                                                                            |
| `knip`                             | root                               | Unused file, export and dependency check                                                                    |
| `vitest`                           | root, `@bloom/tests`               | Test runner                                                                                                 |
| `@commitlint/cli`                  | root                               | Commit message check for the commit hook and `pnpm commit:check` ([commits](agents/commits.md))             |
| `@commitlint/config-conventional`  | root                               | Conventional commit rules that `commitlint.config.ts` extends                                               |
| `husky`                            | root                               | Installs the `commit-msg` hook on `pnpm install`; a convenience, CI enforces                                |

## Compatibility constraints

- TypeScript is pinned to 6.0.x because `typescript-eslint` 8.76 supports `typescript <6.1.0`.
- Vitest is pinned to 4.1.x because `@cloudflare/vitest-pool-workers`, the supported Worker test environment later tickets need, supports `vitest ^4.1` only.
- `esbuild` and `workerd` install scripts are denied in `allowBuilds`; both ship their platform binaries as optional dependencies, so the scripts are not needed.
- pnpm's default minimum release age applies with `minimumReleaseAgeStrict: true`, so pnpm cannot silently add release-age exclusions; none are configured.
- `verifyDepsBeforeRun: false` stops pnpm 12 from re-resolving and rewriting the lockfile before `pnpm verify` starts; the frozen install inside `pnpm verify` is the lockfile check.

## Verification scope

- Knip runs twice. `knip --include-entry-exports` fails on any file, export, dependency or catalog entry nothing uses, tests included. `knip --production` fails on internal exports and files kept alive only by tests. A package's entry exports may be covered by tests before their first consumer lands. `treatConfigHintsAsErrors` fails on stale Knip configuration.
- Prettier skips the pre-existing approved documents under `docs/adr/`, `docs/agents/`, `docs/architecture/`, `docs/discovery/` and `docs/spec/` so this change does not rewrite normative text. Formatting them is a separate, reviewed change. Every other file is checked.
- Import restrictions, comment rules and vulnerability scanning are owned by #16; artifact/privacy assertions by the tickets that introduce the artifacts.
