# Testing

## Testing Decisions

### What makes a good test

Test external behavior through a public interface, at the [cheapest seam](../agents/testing.md#cheapest-proof) that can observe it; never assert on implementation details such as table layouts, internal call order or private helpers. Each test should fail for a user-visible or contract-visible regression and survive refactoring. Prefer real transactions, real date arithmetic and real schema validation over mocks; inject only time, randomness, storage failure and outbound provider responses. Stronger verification is required for data loss, access boundaries, offline transitions, backup/restore, predictions and reminder changes. Report evidence (commands run, device/OS/build, results), not confidence.

### Seams (confirmed)

1. **Domain interface**: pure functions for calendar dates, validation, summaries, prediction evaluation and reminder planning. Vitest plus fast-check properties.
2. **Local command/query interface**: account-scoped commands and projections, against fake IndexedDB in Vitest for breadth and confirmed in Playwright WebKit for browser semantics (transactions, versionchange, quota, cross-tab). Primary seam for logging, corrections, gaps, pause, sign-out fence, delete, restore and reminder intent.
3. **Backup file interface**: export/inspect/replace, invoked through seam 2; known-answer vectors from standard primitives, tamper/wrong-password/owner/version/size failures, round trips.
4. **Worker boundary**: HTTP operations and the Cron handler against local D1 in Cloudflare's supported local test environment, with injected clock and a fake FCM/OAuth transport at the outbound fetch edge; plus the remote development environment for real SQL/cron/auth.

Plus component tests of `apps/web` under jsdom for UI states, names, keyboard actions and structural axe checks; Playwright journeys over the built PWA and local Worker (synthetic data, storage and network-egress inspection, axe checks) only for what needs a real browser, at most one new journey per ticket unless the ticket gives the reason **(product-owner decision, 2026-12-24)**; and a recorded real-iPhone evidence protocol (model, OS/build, installed context, release, result) for gates that desktop or simulator runs cannot satisfy.

### Prior art

Prior art is the approved test strategy in the [architecture quality section](../architecture/README.md#quality-validation-and-release-gates) and the scenarios in [validation-scenarios](../discovery/validation-scenarios.md). The first tickets establish the patterns (fixture builders, property generators, IDB harness, Worker harness) that later tests reuse.

#### Domain test support

Domain tests reuse `packages/domain/src/test-support/`:

- `calendar-dates.ts`: fast-check arbitraries for valid, impossible and malformed dates, time zones and offset-transition days, and synthetic builders (`day`, `clockAt`, `localClock`, `startOfDayClock`, `withAmbientTimeZone`).
- `periods.ts`: arbitraries for valid, end-before-start and malformed periods and for non-overlapping period histories with and without incomplete history gaps (`periods`, `endBeforeStartPeriods`, `malformedPeriodInputs`, `periodPlacements`, `periodHistories`, `gappedHistories`).
- `logging-records.ts`: arbitraries for daily observations and sexual encounters with any mix of omitted and explicit answers, non-empty selections, disallowed values and mixed exclusive sets (`dailyObservations`, `recordedDailyObservations`, `sexualEncounters`, `selections`, `disallowedValues`, `mixedDischargeSets`, `mixedProtectionSets`).
- `prediction-policies.ts`: test prediction policies for all four outputs, returning `available` estimates around the reference date (`availablePolicies`) or `unavailable` with a chosen reason (`unavailablePolicies`). Every test policy ID starts with `test-policy-`, which `pnpm bundle:check` keeps out of the web build.

#### Local command test support

Local command tests reuse `apps/web/src/local/test-support/`:

- `account-stores.ts`: the test account ID, a dump of every account store and an injected quota failure, over any IndexedDB; the WebKit harness uses it too.
- `fake-indexeddb.ts`: a fresh fake-IndexedDB factory per test, an opened test account with an injected clock and sequential IDs, a test-only fence setter, a test-only control database upgrade, a seeder that writes a store dump at a chosen schema version, a native snapshot of the account or control database (version, stores, indexes, records), a held connection that dumps and restores every account store cheaply enough to use after each step of a property (one transaction per store, so await every command first), a factory whose latest connection a test can close as the browser would, command probes for a hook between validation and the transaction and a storage failure before commit. Importing it lets Dexie live queries run in Node; projection tests record emissions and await the next one instead of waiting.
- `migration-check.ts`: the migration check over the released versions, their fixtures and hashes.

#### Wording regression list

The wording regression list (A5.7) is `apps/web/src/test-support/forbidden-wording.ts`. A ticket that adds copy about estimates adds its screens to `apps/web/src/app/forbidden-wording.test.tsx`, and a newly forbidden phrase goes on the list with a seeded case.

#### Component test support

Component tests reuse `apps/web/src/test-support/`:

- `render-component.ts`: renders a component, unmounts it after the test, and returns the user-event session and an axe check that names each failing rule ([component tests](../agents/testing-ui.md#component-tests)).
- `describe-violations.ts`: names each axe rule that fails and its elements, for component tests and journeys.
- `component-environment.ts`: the `app` project's setup file; it gives `.test.tsx` files a jsdom document and leaves `.test.ts` files in Node.

#### WebKit tests

WebKit tests live in `apps/web/browser-tests/` and run with `pnpm test:browser`, the last `pnpm verify` step. Playwright serves the built app from the local Worker, and journeys use the `test` fixture of `journey.ts` ([journeys](../agents/testing-ui.md#journeys)). Local command tests open a separate built page (`harness/`), which Playwright answers on the same origin without adding it to `apps/web/dist`; it exposes the real `local/` module on `window.localHarness`; tests hold an account through `evaluateHandle` and call its commands. Each test gets a fresh browser context, two pages in one context share its IndexedDB, and a function exposed to both pages holds them until each has validated. The page also offers the next schema version and a native transaction abort on the second write.

### Required properties and regression suites

- Dates: valid/invalid generation; add/compare/inclusive span; month/year/leap boundaries; round trip through persistence, migration and backup unchanged under any device timezone; "today" assignment around local midnight.
- Selection rules: discharge exclusivity; mood set semantics; symptom presence without intensity; omitted versus explicit (No flow, No spotting noticed, None noticed, Not sure, No method used, orgasm No/Unsure).
- Insights summaries: for arbitrary histories with gaps and unknown ends, averages, ranges and counts use exactly the eligible values defined in Insights summary eligibility, for any today; the listed exclusions equal the items that section excludes; adding or changing optional observations or encounters never changes cycle or duration summaries.
- Noninterference: arbitrary observation/encounter changes never change any prediction output (enforced by type and by property).
- Cycle length: every output uses the same cycle length for any set value and history; the usual period length changes only how many days an expected period covers.
- Period invariants: end ≥ start; overlap rejection; no auto-merge/split; gap re-anchoring.
- Prediction safety regressions (per output, using P1-selected criteria once defined): no output for insufficient/unsupported/paused/contraception inputs; no default other than the documented 28-day starting cycle; an expected start never moved forward by a passing day; one date, never a range, for the next period, ovulation and phase change; stale snapshot invalidated on every trigger; basis and provenance present on every available result; no forbidden wording in rendered outputs or reminder templates.
- Command concurrency: stale revision conflicts; late completion cannot overwrite newer state; fence checked inside transactions.
- Import: round trip of all fields including hidden encounters; every rejection preserves the current dataset.
