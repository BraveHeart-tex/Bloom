# Local commands and persistence

### Local commands and their contracts

All health mutations go through commands. Each command: validates input with a boundary schema; checks the active account and the signed-out fence inside the transaction (the fence copy in the account's `meta` record, per the [architecture](../architecture/README.md#local-persistence-and-durability)); reads and writes every affected store in one read-write transaction, including data revision increment and the reminder-dirty marker; uses expected revisions on edits; never awaits network or crypto inside the transaction. Results are discriminated: `committed` (with new revision), `invalid` (field-level reasons), `conflict` (stale revision, overlapping period or disabled sexual-activity section), `resolution-required` (gap anchoring), `fenced` (signed out or account changed), `storage-failed` (with a safe code, below).

#### Storage failure codes

`storage-failed` carries only its code, never the error, its name or its message, and a failed command writes nothing whatever the code. Commands, queries, projections and `openAccount` share the codes, checked in this order against the names of the error and its `inner` chain:

| Code | Returned when |
| --- | --- |
| `quota-exceeded` | The browser refused the write for lack of space (`QuotaExceededError`) |
| `unavailable` | The database cannot be opened or used, for example because its connection is closed |
| `interrupted` | The transaction ended before it committed: `AbortError`, `TransactionInactiveError` or `PrematureCommitError`. Awaiting something other than the database inside a transaction, a programming error, also surfaces as `TransactionInactiveError`, so it returns this code too |
| `unexpected` | Any other error, such as `TypeError`, `ConstraintError`, `DataError` or `InvalidTableError`; usually a programming error, not a storage condition |

#### Command list

| Command | Notes |
| --- | --- |
| Record period start | Date defaults to today; optional inclusive end, end ≥ start, saved in the same write; overlap check; a split gap needs an answer for each side that has days, tied to that gap, or returns `resolution-required` |
| Set/clear period end | Inclusive; end ≥ start; at most 14 days after today; overlap check |
| Correct period dates | Expected revision; gap re-anchoring, as in Record period start |
| Delete period | Gap re-anchoring; invalidates forecasts |
| Set/clear daily observation field | Per-field set/clear on a date; expected revision, absent when the day has no observation; deletes empty records |
| Add/edit/delete encounter | Only when section enabled, checked inside the transaction, else `conflict`; expected revision on edit and delete; an edit replaces every detail and keeps the date; to change the date, delete the encounter and add it again **(product-owner decision, #560, 2026-12-30)**; delete is explicit; add/edit commits on Done, including a date-only record; new encounters after device-local today are refused **(product-owner decision, #39, 2026-12-30)** |
| Mark/remove incomplete gap | Anchors must be consecutive recorded periods or an open boundary; one gap per interval |
| Set contraception context / prediction pause | Invalidates forecasts and reminder intent |
| Set/clear cycle length | 15 to 90 whole days, else `invalid`; invalidates forecasts and reminder intent |
| Set/clear usual period length | 1 to 14 whole days, else `invalid`; changes no recorded period; invalidates forecasts and reminder intent |
| Close onboarding | Records on this device, for this account, that onboarding was closed; repeating it changes nothing |
| Set usual period length in onboarding | Saves the length and, when shown, the last day of the period just recorded, in one transaction or not at all; with a last day, expected revision of that period, else `conflict`, also on overlap; invalidates forecasts and reminder intent |
| Set sexual-activity visibility | Presentation only; explains retention; on while never saved, and a saved choice is kept **(product-owner decision, #756, 2027-01-02)**; while disabled, projections return no encounters or encounter dates |
| Set reminder preferences | Marks reminder intent pending |
| Undo last change | Validated inverse command; expects the data revision its change committed |
| Answer check-in | Not yet stores the answer and its local date in the forecast snapshot, and a later answer replaces it. [Not a health observation](prediction.md#prediction-contract): it advances no data revision and marks no reminder pending, so an undo still works after it |
| Replace dataset from backup | Restore contract |
| Delete tracking data | Deletion contract |

#### Drafts, autosave and undo

Encounter add/edit drafts commit only on **Done**, rather than autosaving each choice. Opening and dismissing a new encounter form creates nothing; dismissing an edit discards its changes. Done may save a date-only record. A failed commit keeps the draft available for retry **(product-owner decision, #39, 2026-12-30)**.

Autosave and undo:
- The chosen answer shows at once. A save still pending after 1 second shows as pending until it finishes; "Saved" is announced to screen readers only after `committed` and not shown. On failure it keeps the draft visible as unsaved with retry; it never shows saved for an uncommitted change.
- Writes to the same entity are serialized; a late completion cannot overwrite a newer choice (revision check).
- **(approved spec choice)** Undo covers the most recent committed change in the current logging view, is offered only when that change erased two or more answers **(product-owner decision, #512, 2026-12-29)**, remains available until the next change, leaving the view, sign-out or account switch, and fails with `conflict` if any change committed since, in any tab, also when the record was deleted and recorded again. Day detail holds the inverse command in memory and replaces it on the next logging commit. A period correction committed from the same detail ends that logging undo.

#### Forecast publication

Forecasts are computed from a consistent snapshot read and published only if the data revision still matches; otherwise recompute. The forecast query always evaluates current data and returns that evaluation, never the stored snapshot. Publishing stores one `forecastState` row per output with its result, policy ID and version, and input data revision. It is not a health change: it advances no data revision and marks no reminder pending, and it is `fenced` like a command. Publishing keeps the **Not yet** answer, which has its own `forecastState` row, and the query returns that answer's date with its results. Every command that changes a forecast input discards the snapshot, with that answer, in its own transaction, and publishing over a snapshot made by another policy version discards that one first; both mark reminder intent pending.

### Local persistence

Stores per account database and the control database are as in the [architecture store table](../architecture/README.md#local-persistence-and-durability). Additional contracts:

#### Accounts and access state

- One database per account ID plus one origin-level control database. Ownership comes from server-issued identity only. The same approved email maps to the same account ID on any device.
- The offline-access marker is an account's `access` row in the control database with state `granted`; the other states are `signed-out` and `revoked`. At most one account has it. The app opens that account through `openLocalStore`'s `openMarkedAccount`, which returns the `openAccount` result unchanged. With none, it returns `revoked` when the account whose access changed last was revoked, else `no-access`; with more than one it returns `no-access`. In each case the app shows no history and opens no account database, except to finish an interrupted fence. A control database that cannot be read returns `reload-required` or `storage-failed`, never `no-access`.
- Access commands (`startSignIn`, `completeSignIn`, `signOut`, `revoke`) write the control database first, in one transaction, then the account's `meta` copy of the fence. Each access change takes a version above every earlier one on the device, and the copy accepts only a newer version, so a late write never undoes a newer fence. A session keeps the version it opened with, so it stays `fenced` even after a new sign-in. A fence whose copy was interrupted stays marked `fenceCopyPending`, and the next `openMarkedAccount` finishes it.
- Opening a revoked account returns `revoked`, and signing it out keeps it revoked, until a sign-in as that account completes. Its records stay.
- Every open page watches its account's `access` row. When access ends, in any tab, the page disposes its projections and `openLocalStore`'s `onAccessEnded` is called once, so views can clear.

#### Projections and indexes

- Reactive projections are keyed by account ID and data revision; account change disposes subscriptions before the next account renders. Projections return only the range/summary a screen needs. A projection emits after each committed command and never for a refused one. No second in-memory health store.
- Index only what queries need (period start, daily observation date, encounter date).

#### Database upgrades and connections

- Account and control databases, migration rules: schema versions are monotonic; released migrations are immutable; every supported old version has a representative fixture. Migrations preserve date strings and unknown/explicit distinctions.
- Account database, upgraded or deleted by another page: a blocked upgrade closes old connections and prompts reload. When another page upgrades or deletes the open account's database, the connection closes, `openLocalStore`'s `onReloadRequired` is called, and the connection never reopens, so later commands in that page return `storage-failed` (`unavailable`) until it reloads.
- Account database, newer than the running code: outdated code never uses it. Every open of it, reopens included, compares the stored schema version with the newest declared one before Dexie can patch the schema, and refuses a newer one without changing it. `openAccount` then returns `reload-required`, after the signed-out check that returns `fenced`.
- Account database, connection closed by the browser: the session reopens it on its next command unless the account database was upgraded since. If it was, the session calls `onReloadRequired` and never reopens, as after another page's upgrade.
- Control database, newer than the running code: it follows the same rules as a newer account database, with the same check, except that `openAccount` returns `reload-required` before the signed-out check, because outdated code cannot trust what it reads there; it creates no account database.
- Control database, upgraded or deleted by another page: the connection closes and never reopens, `onReloadRequired` is called, and every later `openAccount` in that page returns `reload-required`. An account session already open keeps its own fence check in the account's `meta` record.
- Control database, connection closed by the browser: the connection reopens at the next `openAccount` unless the control database was upgraded since.
- Account and control databases, failed migrations: a failed migration leaves prior data intact and shows a recovery path (retry, export if readable, restore). Never clear a database to recover.
- Account schema versions are declared in order in `apps/web/src/local/migrations/`, one self-contained file per version (`v<n>.ts`). Opening an account whose upgrade throws returns `migration-failed`; the upgrade transaction aborts and the previous version's data stays readable. Releasing a version adds it to `released.json` with the SHA-256 of its `v<n>.ts` and adds its fixture `fixtures/v<n>.json` (`{ version, stores }`, synthetic data); released versions are the oldest declared ones. `pnpm test` fails when versions do not increase, a released version lacks its fixture, or a released migration file differs from its recorded hash. Until the first production release v1 is unreleased and may change, and so may control schema version 1, which is declared in `databases.ts`.

#### Storage persistence and loss

- Request persistent storage where supported and show the result honestly; recommend encrypted export. The storage status is `granted` only when `persist()` resolves true, `not-granted` when it resolves false or rejects, and `unsupported` when the API is missing. Reading the status uses `persisted()`, which never prompts, and only a user action calls `persist()`. The status carries a usage or quota estimate only as the browser reported it. Quota or unavailable storage produces `storage-failed`, never a false saved state.
- Evicted or fresh account store: offer restore or new history; never reconstruct from the server. Lost control database: require online sign-in.
