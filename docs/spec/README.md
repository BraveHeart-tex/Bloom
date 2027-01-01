# Bloom MVP implementation specification

Status: **approved specification**, 2026-12-20, including the product owner's [specification review refinements](../discovery/period-tracker.md#specification-review-refinements). Derived from approved discovery and the accepted architecture review. Ready for `/to-tickets`. No application code, tooling, scaffolding or tickets exist. Every validation gate named here is **unpassed**; nothing in this document asserts that a gated capability already works.

## Authority and how to use this spec

This spec turns approved decisions into observable behavior, invariants, contracts, failure handling and acceptance criteria. It does not replace the sources that own those decisions; when a ticket needs rationale or exact provider/library evidence, follow the link instead of re-deriving it.

| Source | Owns |
| --- | --- |
| [Discovery decisions](../discovery/README.md) | Approved product behavior and scope |
| [Engineering standards](../discovery/engineering-standards.md) | Mandatory privacy, prediction, accessibility, calendar-date and quality policies |
| [Validation scenarios](../discovery/validation-scenarios.md) | Required behavior scenarios and engineering-owned gates |
| [Architecture review](../architecture/README.md) | Technical direction, threat model, retention table, gate table |
| [ADR 0001](../adr/0001-local-health-history-and-minimal-reminder-data.md) to [ADR 0006](../adr/0006-client-schedules-and-bounded-push-delivery.md) | Consequential decisions (ADR 0004 trust model is accepted; others recommended and gated) |
| [Glossary](../../GLOSSARY.md) | Domain vocabulary; use it in tickets, code names and tests |
| [Interview record](../discovery/period-tracker.md) | Provenance (Q-numbers) only |

Precedence: discovery owns behavior, architecture/ADRs own technical choices, this spec owns how they are decomposed into contracts and acceptance criteria. If a ticket finds a material contradiction between them, stop and surface it; do not resolve it silently.

Decisions made here that the sources left to engineering are marked **(spec choice)**; those the product owner approved in specification review are marked **(approved spec choice)** and carry the same weight as discovery decisions. Remaining spec choices may be refined by U1 design review or gate evidence without a new product decision, provided they stay within approved scope.

## Implementation Decisions

### Technical vocabulary (not domain glossary terms)

These implementation terms appear in contracts below. They are not health-domain concepts; propose glossary additions through domain-modeling only if they leak into product language.

- **Account ID**: server-issued opaque identifier for an approved email; the local owner key.
- **Offline-access marker**: persistent, account-specific local flag allowing the account's local history to open without network; not a credential.
- **Signed-out fence**: durable local state that forbids all reads, writes and display for an account until a new explicit online sign-in completes.
- **Data revision**: monotonic counter on an account's local dataset, advanced by every committed command.
- **Dataset generation**: counter advanced by restore and Delete tracking data; invalidates everything derived from the previous dataset.
- **Planning episode**: the interval governed by the current forecast snapshot, from its computation until a recorded next period start, invalidation, pause or context change closes it.
- **Forecast snapshot**: the persisted current planning result (per output), with its input data revision and policy version.
- **Reminder intent**: the latest locally desired reminder state and whether it is pending upload.
- **Reminder instruction**: one server-held upcoming delivery item.
- **Device epoch**: server counter for the account's active reminder device, advanced on confirmed handover.
- **Schedule revision**: monotonic version of the full instruction list for a device epoch.
- **Cleanup capability**: narrow secret authorizing only pause/delete/revoke for one account and device epoch.

### Section files

Read the files your ticket's `## Read` section names. To find a rule by its section name, use this table.

| File | Covers | Read when |
| --- | --- | --- |
| [product.md](product.md) | Problem, solution, user stories, out of scope | Checking what a story asks for or whether work is in scope |
| [engineering.md](engineering.md) | Module boundaries and dependency direction; privacy, security and trusted-code controls; engineering standards | Adding a module, import, dependency, script, log or outbound request |
| [records.md](records.md) | Calendar-date contract; domain records and invariants, including Insights eligibility | Reading, validating or summarizing a date, period, observation, encounter, gap or setting |
| [local-data.md](local-data.md) | Local commands, autosave and undo; local persistence | Writing local data, or changing a store, schema or migration |
| [prediction.md](prediction.md) | Prediction interface, results, rules and check-in | Evaluating or consuming any estimate |
| [prediction-policies.md](prediction-policies.md) | Expected-period, ovulation, fertile-window and phase policies, with sources and copy | Implementing or showing a specific estimate |
| [presentation.md](presentation.md) | Navigation, Today states, Calendar, Insights, copy, primary visual viewport, accessibility | Designing or building any screen |
| [access.md](access.md) | Access and session; Delete tracking data | Working on sign-in, sign-out, account switch or deletion |
| [backup.md](backup.md) | Backup file, export and restore | Working on export, import or restore |
| [reminders.md](reminders.md) | Client reminder planning | Generating or reconciling reminder instructions |
| [server.md](server.md) | Server API; scheduler and delivery; retention and operator access | Changing the Worker, D1 or push delivery |
| [pwa.md](pwa.md) | PWA lifecycle and deployment; supported platform | Working on the service worker, updates or offline start |
| [testing.md](testing.md) | Test quality bar, seams, prior art, required properties | Adding or changing a test |
| [acceptance.md](acceptance.md) | Acceptance criteria by area | Checking the observable outcome of a feature |
| [gates.md](gates.md) | Validation gates and their required evidence | Collecting gate evidence or releasing gated work |
| [review-notes.md](review-notes.md) | Approved interpretations, review outcome, suggested delivery order | Resolving an apparent conflict between the spec and its sources |
