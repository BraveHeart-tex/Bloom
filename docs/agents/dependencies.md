# Dependency policy

Bundled dependencies run with the application's privileges ([ADR 0004](../adr/0004-access-and-browser-trust.md#mandatory-security-requirements)), so each one is reviewed as application code. The record of every direct dependency and its purpose is [docs/dependencies.md](../dependencies.md).

## Adding or changing a dependency

- Prefer no dependency. Code that processes health records, decrypted backups or passwords gets the strictest bar.
- Pin the exact version in the `catalog` of [pnpm-workspace.yaml](../../pnpm-workspace.yaml) and reference it as `catalog:` from the workspace `package.json`.
- In the same change, add or update its row in the record's Packages table: package, workspace (`root` or the package name) and purpose. Remove the row when the dependency goes.
- Review what the change brings in: the package's capabilities (network, filesystem, `eval`, global state), the transitive packages the lockfile diff adds or moves, and any install or build script. Name the review in the commit or evidence.
- Commit the updated `pnpm-lock.yaml`. `pnpm verify` installs with `--frozen-lockfile`.

A direct dependency without a row, or a row naming a dependency no workspace declares, fails `pnpm verify` (`scripts/dependency-policy.test.ts`).

## Adding a shadcn component

Run the pinned CLI from the repository root:

```sh
yes n | pnpm dlx shadcn@4.24.1 add <component> -c apps/web --yes
```

It writes to `apps/web/src/ui/` and, when the component needs a package, to `apps/web/package.json`, `pnpm-workspace.yaml` and `pnpm-lock.yaml`. `yes n` keeps the owned files: `--yes` does not answer the overwrite question, and without an answer the CLI exits 0 having written nothing. Then review the source as application code:

- Keep only sizes of at least 44 px, and remove its focus styles (`outline-none`, `focus-visible:*`): `app.css` draws the one focus ring on every control.
- Remove `dark:` variants and `animate-*` classes, which need a package Bloom does not have.
- Match its tokens to those in `apps/web/src/app/app.css`. Tailwind emits nothing for a token that is not there, without an error. The theme holds only Bloom's colors, text sizes, radii and shadows, so stock values such as `bg-red-500` and `shadow-md` are not there. `pnpm lint` reports these (`bloom/design-tokens`); [DESIGN.md](../../DESIGN.md) says which token to use.
- Replace a `lucide-react` import, which the CLI does not install, and any Button variant or size `button.tsx` does not have. `pnpm typecheck` reports both.
- Record each new package as above.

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
