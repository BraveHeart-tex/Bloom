# Dependency policy

Bundled dependencies run with the application's privileges ([ADR 0004](../adr/0004-access-and-browser-trust.md#mandatory-security-requirements)), so each one is reviewed as application code. The record of every direct dependency and its purpose is [docs/dependencies.md](../dependencies.md).

## Adding or changing a dependency

- Prefer no dependency. Code that processes health records, decrypted backups or passwords gets the strictest bar.
- Pin the exact version in the `catalog` of [pnpm-workspace.yaml](../../pnpm-workspace.yaml) and reference it as `catalog:` from the workspace `package.json`.
- In the same change, add or update its row in the record's Packages table: package, workspace (`root` or the package name) and purpose. Remove the row when the dependency goes.
- Review what the change brings in: the package's capabilities (network, filesystem, `eval`, global state), the transitive packages the lockfile diff adds or moves, and any install or build script. Name the review in the commit or evidence.
- Commit the updated `pnpm-lock.yaml`. `pnpm verify` installs with `--frozen-lockfile`.

A direct dependency without a row, or a row naming a dependency no workspace declares, fails `pnpm verify` (`scripts/dependency-policy.test.ts`).

## Install and build scripts

`strictDepBuilds: true` makes `pnpm install` fail on any dependency with an install or build script (`preinstall`, `install`, `postinstall`, native builds) that `allowBuilds` in pnpm-workspace.yaml does not decide. To decide one:

- Read the script and what it downloads or runs.
- Deny it with `<package>: false` when the package works without it, as `esbuild` and `workerd` do. Allow it with `true` only when it must run, and record why in the record's Compatibility constraints.
- Never approve builds in bulk (`pnpm approve-builds` with everything selected, or a wildcard).

## Vulnerability scan and exceptions

The `audit` workflow runs `pnpm audit` on every push to `main`, daily and on demand. It is separate from `pnpm verify`, which makes no advisory-database call. Each run also checks that the scan still fails on a committed vulnerable lockfile. A red `audit` run is fixed forward like a red `verify`:

1. Upgrade or replace the affected package, when a fixed version exists.
2. Otherwise, after reviewing whether the advisory applies, add an exception for that one advisory: its GHSA ID under `audit.ignore` in pnpm-workspace.yaml, and a row in the record's Audit exceptions table with the package and the justification (why it does not apply, or what is accepted until when). Remove both when the advisory is fixed.

No global mute: no `--audit-level` or other severity floor, no `--ignore-unfixable`, `--ignore-registry-errors` or `--prod`/`--dev` filtering, and no exception that names more than one advisory. `scripts/dependency-policy.test.ts` fails on each of these and on an exception without a justification.
