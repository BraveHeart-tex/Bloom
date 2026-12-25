# One way at each boundary

Status: accepted, 2026-12-22.

## Requirement

Agents copy the nearest existing pattern. Where a boundary has two ways to do the same job, such as two validation libraries, two storage entry points or several Worker handler shapes, each new change picks one at random and the two drift apart. Each boundary needs one obvious way, recorded where an agent reads before building.

## Decision

- **Validation:** `@bloom/domain` validators check user commands and records. Zod checks only untrusted transport and files: Worker requests, backup files and persisted-version migration. Its schemas live in `packages/contracts` or the backup module. Contracts import `z` from `#zod`, which is `packages/contracts/src/zod.ts` and turns off the runtime code generation that the CSP blocks. Domain imports no Zod.
- **Local storage:** Dexie and `apps/web/src/local/databases.ts` are used only inside `apps/web/src/local/**`. Restore is a `local/` command: `backup/` decrypts and parses a file, then hands `local/` a validated import model.
- **Browser storage and network:** `localStorage`, `sessionStorage`, `indexedDB` and `document.cookie` are used only in `apps/web/src/local/**`, `caches` only there and in `apps/web/src/pwa/**`, and `fetch` only in `apps/web/src/api/**` and `apps/web/src/pwa/**`. No web code uses `XMLHttpRequest`, `WebSocket`, `EventSource` or `navigator.sendBeacon`.
- **API client:** `apps/web/src/api/client.ts` is the one way the web app calls a Worker operation. Each operation is a method that sends its request, parses the reply with its `@bloom/contracts` schema and returns a result: `answered`, `rejected` with a safe error code, `unreachable` or `invalid-response`. The Worker and the client share that schema, and replies tolerate unknown fields so that an older installed app keeps working.
- **Worker requests:** one `route(schema, handler)` entry point, `apps/api/src/http/route.ts`, validates the request, applies the security headers and maps failures to safe codes. A handler takes the validated input and returns a `Reply`; it never reads a request body or builds a `Response`. `GET` is a page navigation, whose failure redirects to the app; every JSON operation is a `POST` and passes the Origin, content type and body-size checks. `env.DB` is used only in `apps/api/src/store/**`.
- **Clock and randomness:** the real clock and randomness are read only in the composition roots `apps/web/src/local/local-store.ts` and `apps/api/src/index.ts`, and injected from there. `crypto.getRandomValues` is called only in the future backup crypto module. Domain code and its tests read no `Temporal.Now`, `Math.random` or `performance.now`.
- **Calendar dates:** only `packages/domain/src/calendar-date.ts` casts to `CalendarDate`. Everything else, tests included, gets one from a domain function that checked it.
- **Diagnostics:** no `console` in `apps/**` or `packages/**` until an allowlisted metrics helper exists.
- **Results:** a `switch` on a result's `kind` handles every member. No `default` branch stands in for a refusal. A local command's `CommandResult` is always read: returned, assigned and read, passed on or switched on, in tests too. A bare `await` of a command, or `void` before one, would let a view say "saved" for a change that was refused. Test setup commits through `commitForTest`, which throws on a refusal.

## Evidence and alternatives

The domain validators already return `Validated<T>` with field-level `InvalidReason` codes that local commands pass through unchanged, so commands need no second schema language. Zod earns its place where input crosses a trust boundary as untyped bytes. The architecture review already confines Dexie to `local/` command and query interfaces and rejects a pluggable storage abstraction for a single adapter. A single `route` makes the security headers and safe failure codes impossible to forget on one branch. Injected clocks and randomness keep domain and command tests deterministic.

## Rejected

- **Zod everywhere, including commands.** Rejected: it would duplicate the domain validators, put a transport library into command and record rules, and break the rule that domain imports no Zod.
- **Dexie outside `local/`.** Rejected: views and backup would each own transactions, revisions and storage-failure mapping that `local/` commands already provide once.
- **Ad-hoc Worker handlers that apply headers per branch.** Rejected: one missed branch ships a response without the security headers or with an unsafe failure code.
- **A pluggable storage abstraction.** Rejected: Bloom has one storage adapter per runtime, and an interface for a second one that does not exist adds indirection without a varying behavior to test.

## Risks and validation

`pnpm lint` enforces the storage, network, clock and randomness, calendar date, diagnostics and results rules, and `scripts/eslint-boundaries.test.ts` fails if one stops firing: Dexie and `local/` internals are restricted imports outside `apps/web/src/local/`; the browser storage and network globals are restricted per folder in `apps/web/src/**`, also through `window`, `self` or `globalThis`; `Date.now`, `Temporal.Now`, `Math.random`, `randomUUID`, `getRandomValues`, `performance.now` and `Date` construction are restricted in `apps/**`, tests included, outside the two composition roots; `Temporal.Now`, `Math.random` and `performance.now` are restricted in `packages/domain/**`; a cast to `CalendarDate` is restricted in `apps/**` and `packages/**` outside `calendar-date.ts`; `no-console` errors in `apps/**` and `packages/**`; `switch-exhaustiveness-check` counts no `default` as handling a union member; and `bloom/no-ignored-result` (`scripts/eslint/no-ignored-result.ts`) rejects a dropped `CommandResult` in `apps/web/**`, tests included. It recognizes the type, not the command's name, but does not see a result that a `.then` callback or `Promise.all` drops, so review still catches those. The `crypto.getRandomValues` exception for the backup crypto module lands with that module. In `apps/api/src/**`, `env.DB` is restricted outside `store/`, tests included; and reading a body or building a `Response` is restricted outside `http/route.ts` and tests, except that `security-headers.ts` rebuilds the response it secures and `auth/google.ts` reads Google's replies. The rule sees names, not types, so review still catches a body read through a renamed method. The validation split is not linted: review against this ADR catches drift there. `Invalid` is declared once in `packages/domain/src/validation.ts` and local results import it, so a command's refusal and a validator's failure cannot diverge. The validation split is also stated in the [architecture review](../architecture/README.md).
