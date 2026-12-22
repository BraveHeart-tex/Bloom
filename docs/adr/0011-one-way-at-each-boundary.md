# One way at each boundary

Status: accepted, 2026-12-22.

## Requirement

Agents copy the nearest existing pattern. Where a boundary has two ways to do the same job, such as two validation libraries, two storage entry points or several Worker handler shapes, each new change picks one at random and the two drift apart. Each boundary needs one obvious way, recorded where an agent reads before building.

## Decision

- **Validation:** `@bloom/domain` validators check user commands and records. Zod checks only untrusted transport and files: Worker requests, backup files and persisted-version migration. Its schemas live in `packages/contracts` or the backup module. Domain imports no Zod.
- **Local storage:** Dexie and `apps/web/src/local/databases.ts` are used only inside `apps/web/src/local/**`. Restore is a `local/` command: `backup/` decrypts and parses a file, then hands `local/` a validated import model.
- **Worker requests:** one `route(schema, handler)` entry point applies the security headers and maps failures to safe codes. `env.DB` is used only in `apps/api/src/store/**`. `route` is built in [#24](https://github.com/BraveHeart-tex/Bloom/issues/24).
- **Clock and randomness:** the real clock and randomness are read only in the composition roots `apps/web/src/local/local-store.ts` and `apps/api/src/index.ts`, and injected from there. `crypto.getRandomValues` is called only in the future backup crypto module.
- **Diagnostics:** no `console` in `apps/**` or `packages/**` until an allowlisted metrics helper exists.
- **Results:** a `switch` on a result's `kind` handles every member. No `default` branch stands in for a refusal.

## Evidence and alternatives

The domain validators already return `Validated<T>` with field-level `InvalidReason` codes that local commands pass through unchanged, so commands need no second schema language. Zod earns its place where input crosses a trust boundary as untyped bytes. The architecture review already confines Dexie to `local/` command and query interfaces and rejects a pluggable storage abstraction for a single adapter. A single `route` makes the security headers and safe failure codes impossible to forget on one branch. Injected clocks and randomness keep domain and command tests deterministic.

## Rejected

- **Zod everywhere, including commands.** Rejected: it would duplicate the domain validators, put a transport library into command and record rules, and break the rule that domain imports no Zod.
- **Dexie outside `local/`.** Rejected: views and backup would each own transactions, revisions and storage-failure mapping that `local/` commands already provide once.
- **Ad-hoc Worker handlers that apply headers per branch.** Rejected: one missed branch ships a response without the security headers or with an unsafe failure code.
- **A pluggable storage abstraction.** Rejected: Bloom has one storage adapter per runtime, and an interface for a second one that does not exist adds indirection without a varying behavior to test.

## Risks and validation

`pnpm lint` enforces the storage, clock and randomness, diagnostics and results rules, and `scripts/eslint-boundaries.test.ts` fails if one stops firing: Dexie and `local/` internals are restricted imports outside `apps/web/src/local/`; `Date.now`, `Math.random`, `randomUUID`, `getRandomValues`, `performance.now` and `Date` construction are restricted in `apps/**`, tests included, outside the two composition roots; `no-console` errors in `apps/**` and `packages/**`; and `switch-exhaustiveness-check` counts no `default` as handling a union member. The `crypto.getRandomValues` exception for the backup crypto module lands with that module. The validation and Worker request rules are not linted: review against this ADR catches drift there, and `env.DB` is restricted in [#24](https://github.com/BraveHeart-tex/Bloom/issues/24). `Invalid` is declared once in `packages/domain/src/validation.ts` and local results import it, so a command's refusal and a validator's failure cannot diverge. The validation split is also stated in the [architecture review](../architecture/README.md).
