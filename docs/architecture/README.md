# Technical architecture review

Reviewed 2026-12-20. Status: **ready for `/to-spec`**, with explicit implementation/release validation gates; no application implementation or tool configuration. The product owner approved reviewed bundled dependencies and approved application releases as the trusted computing base in [ADR 0004](../adr/0004-access-and-browser-trust.md). The trust decision is resolved; technical validation is not yet complete.

## Authority and handoff

Read this document, the [current discovery decisions](../discovery/README.md), [glossary](../../GLOSSARY.md), and relevant ADRs to execute `/to-spec`. Discovery owns approved behavior; this review owns technical recommendations. The interview and research are provenance, not competing specifications. [Engineering standards](../discovery/engineering-standards.md) and [validation scenarios](../discovery/validation-scenarios.md) remain mandatory. [ADR 0001](../adr/0001-local-health-history-and-minimal-reminder-data.md) is preserved.

No cloud health-history persistence, synchronization, automatic recovery, app privacy lock, Android launch target, or pregnancy-risk calculation is introduced. Phase and fertility estimates remain required MVP scope. An unavailable result for unsupported input is valid behavior; leaving those features permanently unavailable is not completion of the MVP.

Recommendations below select engineering policies, not evidence that they already work. `/to-spec` must turn them into observable acceptance contracts, preserve unresolved gates, and stop dependent implementation when a gate fails. Numeric operational limits below are proposed engineering bounds, not clinical thresholds.

## Stack assessment

| Layer | Recommendation and reason | Material alternative / limitation |
| --- | --- | --- |
| UI runtime/build | React + strict TypeScript + Vite, client rendering. Private offline screens have no SEO or server-rendering need. | Next.js/SSR adds server/client execution risks without an approved benefit. Vue/Svelte would also work; switching has no demonstrated correctness advantage. [Vite supports this build model](https://vite.dev/guide/). |
| Navigation | React Router declarative mode; Today, Calendar, Insights, separate Settings, nested logging views. | Data/framework modes add loading/mutation machinery that Dexie already owns. Reconsider only for an actual route requirement. [Modes](https://reactrouter.com/start/modes). |
| UI foundation | Selected shadcn source components using Base UI; native HTML controls where sufficient. Own the copied code and styles. | Base UI directly is sufficient for unusual controls; React Aria is worth comparing only if the calendar accessibility prototype fails. Avoid mixing primitive libraries by default. [Base UI responsibilities](https://base-ui.com/react/overview/accessibility), [shadcn Vite support](https://ui.shadcn.com/docs/installation/vite). |
| Styling/motion | Tailwind + semantic CSS tokens, self-hosted assets, CSS transitions initially. | CSS modules are replaceable, not an architecture change. No animation framework until a reviewed interaction requires one. Tailwind's [browser baseline](https://tailwindcss.com/docs/compatibility) does not prove each chosen utility works on the supported iPhones. |
| Durable UI state | IndexedDB + Dexie; `dexie-react-hooks` for read projections. React state for drafts, selection and dialogs, small context for active account. | No Redux/Zustand or query-cache mirror initially. SQLite/WASM adds file/runtime/migration complexity; localStorage lacks the required transactional model. No Dexie Cloud. |
| Domain | Pure TypeScript, explicit inputs and result types; Temporal date interface. | No framework, persistence, network, notification SDK or ambient clock inside calculations. |
| Validation | `@bloom/domain` validators for user commands and records; Zod only for untrusted transport and files (Worker requests, backup files, persisted-version migration), with schemas in `packages/contracts` or the backup module ([ADR 0011](../adr/0011-one-way-at-each-boundary.md)). | Static types do not validate files or requests. Avoid repeatedly parsing trusted internal values in render loops. |
| PWA | One custom service worker built with vite-plugin-pwa `injectManifest` and selective Workbox precaching. | `generateSW` is easier but less suitable for coordinated push, navigation, update and privacy rules. [Custom worker support](https://vite-pwa-org.netlify.app/guide/inject-manifest). |
| Backend/hosting | Cloudflare Workers Static Assets + a small TypeScript Worker; D1 only for identity/session/reminder control. One environment per deployment stage. | Cloudflare [recommends Workers Static Assets](https://developers.cloudflare.com/workers/best-practices/). No separate Node server, Firebase database, KV consistency layer or general application backend. |
| Delivery | Approved FCM direction; minimal reviewed messaging/installation code, bundled locally, HTTP v1 from Worker. Subject to security evidence gate T1 and integration gate N1. | Direct standards-based Web Push removes Firebase integration but changes approved direction; contingency only if a documented blocker is established and reviewed. General iOS feasibility is already accepted. |
| Scheduling | UTC Cron every minute + indexed D1 due-work scan, conditional claims and bounded retries. | Durable Object alarms offer per-object coordination; Queues add retry infrastructure. Neither is warranted at this scale before a measured failure of the simpler scheduler. |
| Tests | Vitest, fast-check, Testing Library for UI behavior, Playwright including WebKit; real installed iPhone evidence. | Desktop WebKit is not proof of installed iOS behavior. Tests must cover real persistence and races as well as pure logic. |
| Engineering tools | pnpm workspace and frozen lockfile; TypeScript, type-aware ESLint, Prettier, Knip, ESLint import restrictions. | Start with one boundary enforcement mechanism; dependency-cruiser only if actual graph enforcement exceeds ESLint's capability. Pin supported compatible versions during specification; do not assume every latest major is interoperable. |

These tool choices are replaceable unless they change the data, access, deployment or lifecycle contracts. Consequential decisions are in ADRs [0002](../adr/0002-client-pwa-and-local-persistence.md), [0003](../adr/0003-calendar-dates-and-prediction-contracts.md), [0004](../adr/0004-access-and-browser-trust.md), [0005](../adr/0005-portable-encrypted-backups.md), and [0006](../adr/0006-client-schedules-and-bounded-push-delivery.md).

## System and trust boundaries

```mermaid
flowchart LR
  U[Approved user on iPhone] --> UI[React PWA]
  UI --> D[Pure domain calculations]
  UI <--> DB[(Account-local IndexedDB)]
  UI <--> B[On-device encrypted backup processing]
  B <--> F[User-controlled encrypted file]
  UI -->|Online sign-in| A[Google sign-in]
  UI -->|Session and minimal reminder instructions| W[Worker API]
  A -->|Authorization code and ID token| W
  W <--> M[(D1 identity and reminder metadata)]
  C[UTC Cron] --> W
  W -->|Destination, bounded payload and expiry| G[FCM and platform push service]
  G --> SW[Service worker visible notification]
  SW -->|Open fixed app route| UI
```

The browser origin contains the health store and calculations. The server has no health upload/read/export endpoint. Encrypted manual backups never traverse the backend. The only health-derived egress is the approved minimum upcoming reminder instructions, with detailed payload information only after opt-in. Reminder timing itself is sensitive. Neither generic text nor TLS makes metadata anonymous.

The browser/OS, reviewed bundled dependencies, approved application releases, build pipeline and release publisher are trusted to handle local plaintext. Browser-enforced isolation of every third-party dependency is not required. Different origins are browser-enforced storage boundaries; two databases or npm modules on one origin are not. Approved releases must contain no remote inspection feature or privileged health-record access path. Protecting and auditing release publication is essential because the publisher can change the code.

Residual risks explicitly accepted with this trust model:

- Compromised bundled dependencies could access sensitive local data.
- Compromised or malicious application releases could access or transmit local data.
- Local-first storage does not protect against malicious application code running within the same origin.
- CSP and dependency scanning are defense-in-depth measures, not absolute guarantees; approved destinations can still be abused by compromised code.

[ADR 0004's reconciliation](../adr/0004-access-and-browser-trust.md#explicit-reconciliation-with-discovery) resolves two stronger readings of discovery: the blanket script-access statement does not require a sandbox for trusted bundled code, and operator non-access does not mean immunity to a malicious publisher. It still prohibits every health inspection/upload feature in approved releases. Health records and backup passwords must never leave the device through approved application behavior. The already approved upcoming reminder metadata/detailed-text allowance and user-controlled encrypted manual export remain narrow, explicit exceptions to a blanket no-egress reading; neither permits raw health-record uploads, cloud health storage or diagnostic health data.

Network attackers are addressed by HTTPS/HSTS and server authentication. Account confusion, forged requests, replayed schedules, interrupted writes, stale devices, malformed backups and accidental diagnostics are explicit threats. A compromised OS/browser, extensions with access, an accessible signed-in unlocked device, Google-account takeover and malicious trusted releases are not solved by the sign-in allowlist. No separate app lock is added.

## Frontend and interactions

Feature views compose small reusable controls and read models. Domain commands own cross-record behavior; screen components do not write tables directly. Keep a small interface for commands such as recording/correcting a period, changing an observation, replacing a backup, and deleting tracking data. Do not create a generic repository/service layer per table.

Dexie is the durable source of truth. Reactive queries return the minimal date range/summary needed by a screen. Query dependencies include owner and local data revision; account changes dispose subscriptions before rendering the next account. Mutations occur through commands, never in a live query. [Dexie documents reactive observation and its restrictions](https://dexie.org/docs/dexie-react-hooks/useLiveQuery()). Avoid a second full in-memory health store. Network retry state belongs to the reminder coordinator, not a health-data synchronization engine.

Autosaved selections report saved only after commit. Show a pending state, preserve failed drafts, and provide undo as a validated inverse command. Serialize writes for the same entity; use revisions so a late completion cannot overwrite a newer choice or undo somebody else's later edit. Clear drafts, projections and undo buffers on sign-out/account switch. No sensitive route parameters, query strings, notification URLs or document titles. Calendar selection can remain local UI state instead of exposing a recorded date in access logs.

Mobile layout uses safe-area insets, stable bottom navigation, scroll restoration, keyboard-aware sheets, and controls that work without hover or swipes. Gestures have visible alternatives. Animation uses short transform/opacity transitions, respects reduced motion, and never delays saving or conveys the only state distinction. Concepts must demonstrate real empty, unknown, recorded, estimated, paused and failed-save states before committing visual tokens. shadcn defaults are starting code, not the approved visual design.

Use WCAG 2.2 AA thresholds: text contrast 4.5:1 (3:1 for qualifying large text), meaningful non-text contrast 3:1, visible/unobscured focus, labels and errors, applicable keyboard navigation, accessible status feedback and no color-only meaning, with semantic HTML and appropriate ARIA. Use at least 44 by 44 CSS-pixel primary touch targets as a product baseline, exceeding the AA 24-pixel target minimum where applicable. Verify with automated checks at the primary visual viewport (iPhone 17 portrait, 402×874 CSS pixels, not physical pixels): axe, keyboard order, dialogs and focus return, accessible names and announcements, touch targets, reduced motion and grayscale non-color distinctions. Not required (product-owner decision, 2026-12-20; see the spec's Presentation contracts): manual VoiceOver testing, 200% text-scaling validation, dedicated accessibility certification and separate manual real-device accessibility evidence. Avoid declaring an interactive grid unless its keyboard and screen-reader behavior is implemented. Source: [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Domain and dates

Persist health dates as validated fixed-width Gregorian `YYYY-MM-DD` strings, branded as `CalendarDate`. Reject impossible dates; lexical ordering is safe only after validation. IDs are opaque random IDs; save instants are separate UTC metadata. Never use `new Date('YYYY-MM-DD')`, timezone conversion or elapsed milliseconds as health-day arithmetic.

Use Temporal.PlainDate through a small date interface for addition, comparison and inclusive spans. Provide a pinned maintained polyfill when the tested browser matrix requires it; no assumption of native support on every supported iPhone. Reminder conversion uses ZonedDateTime/IANA zones separately. [PlainDate semantics](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainDate), [timezone disambiguation](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime/from).

Domain records preserve the glossary's distinctions:

- Period: start, optional reported last bleeding date, ID and revision. End before start is invalid. Unknown end is neither ongoing bleeding nor a fabricated end. Duration is inclusive. Spotting and daily flow never move boundaries automatically. No automatic splitting or inferred missing periods.
- Daily observations: optional flow, separate spotting, symptoms with optional intensity, mood selections, optional energy, and discharge choices. Omitted differs from explicit absence. Exclusive discharge options and other approved choice constraints are checked in commands and imports.
- Encounters: separate IDs indexed by calendar date, multiple per day, optional details with explicit unknown/No/Unsure distinctions. Hiding sexual logging changes presentation only; backups retain hidden entries.
- Incomplete gaps: references to surrounding known period records or an explicitly open history segment, without invented missing-event dates. Editing/deleting endpoints must update gap associations atomically or require resolution. Only established consecutive starts produce confirmed cycle lengths; absence of a daily observation does not prove a missing period.
- Context/preferences: explicit ongoing hormonal contraception, manual prediction pause, sexual logging visibility and reminder choices. Encounter methods do not change ongoing contraception context.

Do not infer a past period is complete merely because a later one exists. Present conflicting/overlapping reported intervals for explicit correction rather than silently merging them; the exact correction interaction belongs to the spec. Reject duplicates and internally impossible imported records while preserving the current database.

Prediction interface accepts period history, completeness/context, an explicit reference date and a versioned policy. It returns a discriminated result for each output: available estimate with provenance/uncertainty, unavailable with reason, or paused. Keep possible-start windows, estimated bleeding duration, ovulation, fertile timing and phase separate. Optional observations and encounters cannot enter the prediction input type. No remote model call or training telemetry.

Persist only the small current forecast snapshot needed to preserve a passed possible-start window, plus its input revision and policy version. Estimates never become observations. Recompute/invalidate on period/gap/context corrections, restore, relevant policy changes and resumption. Ordinary daily advancement does not roll a missed window forward. A recorded next start closes the prior planning episode. No indefinite forecast archive. Reminders consume only current eligible results; paused/unavailable outputs generate no corresponding instructions.

**Algorithm selection is a documented, cited policy, not an invented formula.** Under the [prediction approach decision](../discovery/period-tracker.md#prediction-approach-cited-calendar-estimates), each output uses a published calendar method; the only default is a 28-day starting cycle when no usable recorded cycle length exists. Before enabling each output, record method/version, cited sources, eligibility, variability/completeness rules, uncertainty with widening/withholding, contraception resumption and unavailable cases. No dataset evaluation and no ML infrastructure. Synthetic/property tests establish functional invariants; Bloom claims no biological validation or measured accuracy. A rule with no citable source goes to the product owner instead of dropping approved fertility/phase scope.

## Local persistence and durability

Use one Dexie database per opaque account ID plus a small origin-level control database. Account ownership is established by server-issued identity, never a manually typed email or a database-name selector. The same approved email maps to a stable local owner on replacement devices. Databases separate application mistakes; they are not cryptographic isolation against same-origin code or devtools.

| Store | Purpose and useful indexes |
| --- | --- |
| periods | ID, start date, optional end date, revision; start-date index |
| dailyObservations | One record per calendar date, approved optional values, revision |
| encounters | ID, revision, data revision that added it; date index, no daily aggregate replacing individual encounters |
| historyGaps | Gap ID, surrounding period references/open segment |
| settings | Explicit context, pause and local preferences |
| forecastState | Current versioned planning snapshot and input revision |
| reminderIntent | Latest desired revision, pending replacement/cancellation state; no event history |
| meta | Owner, schema/data revision, local dataset generation, backup metadata, the account's copy of the signed-out fence and its access version |
| control database | Access state and version per account (granted, signed out or revoked), one-use sign-in attempt, minimal pending remote cleanup; no erased health records |

Use only necessary indexes. Indexing sensitive fields unnecessarily exposes extra local copies. No generic event-sourcing log or indefinite undo history.

A command validates its input and reads/writes all affected stores in one read-write transaction, including data revision and reminder-dirty marker. Check the current account and the signed-out fence inside the command's transaction: setting the fence writes it to the control database, which decides whether an account opens, and to the account's `meta` record, which every command reads in its own read-write transaction, because one IndexedDB transaction cannot span two databases. IndexedDB serializes the fence write against commands, so a command either commits before the fence or sees it, in every tab. Use unique keys and expected revisions to detect conflicts. Compute network/crypto work before or after transactions, never hold an IndexedDB transaction across those awaits. Derive forecasts from a consistent snapshot and publish only if its revision still matches. A crash after saving but before upload leaves durable pending intent for foreground reconciliation.

Version schemas monotonically; released migration code is immutable, recorded by hash with a fixture per released version and checked in `pnpm test` (see the [spec](../spec/local-data.md#local-persistence)). Migrations preserve calendar-date strings and unknown/explicit distinctions, use transactional upgrades, and have representative old-version fixtures. Handle blocked upgrades/versionchange by closing old connections and prompting reload. Failure leaves the previous data intact with a recovery path; never clear a database to fix a migration. [Dexie migration/transaction rules](https://dexie.org/docs/Tutorial/Design).

Request `navigator.storage.persist()` and inspect persistence/quota when supported; explain the result honestly and encourage encrypted export. Installed status is not a durability guarantee. Handle quota/unavailable-storage errors without a false Saved message. A fresh/evicted store cannot be reconstructed from sign-in or the server; offer restore or a clear new-history state. Losing the control database also loses offline identity, so require online sign-in. No assumption about Safari-tab storage transferring into the installed app. [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/), [quota/eviction behavior](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).

Restore first decrypts, validates, migrates an in-memory import model and computes its authenticated preview. Offer export, warn about newer local data and require explicit replacement confirmation. Freeze local commands and check dataset revision again at confirmation. Replace all health stores/settings in one Dexie transaction; increment the local generation, remove old derived/reminder state and queue recalculation. Never restore session cookies, offline access grants, device registrations, cleanup secrets or old server revisions from a file. Wrong password, ownership mismatch, invalid data, unsupported format, quota failure or interrupted transaction preserves existing health data. Remote schedules may remain stale until reconciliation; display that state.

Delete tracking data transactionally clears health/settings/forecast/undo intent, advances the generation and retains only minimal remote cleanup in the control store. Clear UI memory and close stale subscriptions/tabs. Do not erase allowlist eligibility. Browser/filesystem forensic erasure and deleting external backups are not promised. A successful local deletion and pending remote deletion are separate states.

## Authentication, local access and security

Use Google sign-in on the online sign-in path, avoiding a custom email delivery/authentication implementation. The Worker runs the OpenID Connect authorization code flow with PKCE (`S256`), `state` and a single-use `nonce`, requests only `openid email`, and sends `prompt=select_account`. Use an established JWT library to verify the ID token's signature against Google's published keys, its issuer, audience, expiry and nonce; require `email_verified` and an allowlisted address. Never trust a raw email. Keep the client secret in a Worker secret binding, and discard Google's tokens after verification. [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).

Provision Worker eligibility from one reviewed allowlist definition; deny by default. Bind the Google subject to the account at first sign-in and deny a different subject for the same address. Do not infer aliases or merge account identities.

Keep the cached static shell independent of sign-in redirects; a shell contains no health history and is not a secret. The registered redirect URI is one fixed path under `/api/auth/` per environment. After explicit online sign-in, issue an opaque application session in a Secure, HttpOnly, SameSite cookie, with a fixed 7-day server expiry and hashed session identifier in D1. Authorize every API operation using current account status and its own device/generation constraints. Reject user-supplied account IDs as authority. Sensitive API responses use `no-store`; enforce same-origin CSRF/Origin checks, JSON content type, body size/rate limits and strict schemas. Disable alternate Workers/preview routes that bypass the intended entry point. Avoid browser bearer tokens in localStorage. No Firebase Authentication is needed.

Online API authorization and retained local access have distinct states:

| State | Behavior |
| --- | --- |
| Online API session valid | May reconcile authorized reminder metadata; never grants access to another owner's local database |
| Offline local access granted after sign-in | May reopen that account's local history without the network, even after the online session expires; remote operations wait for reauthentication |
| Signed out locally | No health display, reads or writes; requires explicit online sign-in as the original approved email to reopen |
| Access removed online | Block server operations and invalidate local access when learned; revocation cannot reach a fully offline installed copy |

Do not silently impose online session expiry on offline tracking. Persist an offline-access marker, not a reusable online credential. This is application control, not encryption. On sign-out, first set a durable signed-out fence and invalidate account operations in every tab, then clear projections/drafts and queue pause/online-session revocation. An old cookie or delayed `/session` response must not undo the fence; require a new explicit sign-in completion. On reconnect perform pending sign-out/cleanup before any resume or registration. Sign-out ends only the Bloom session, not the user's Google session.

No local at-rest encryption is recommended as a claimed access barrier: with offline access and no separate user-held unlock secret, an origin-accessible persisted key does not stop that origin or the accessible app from reading records. Rely on OS/browser protections with precise limitations. Backup encryption has a separate user password and is a real cryptographic protection for the file. Neither the allowlist nor account database names provide it.

Mandatory security delivery policy under the accepted ADR 0004 trust model:

- No remotely loaded third-party executable scripts, remote imports, remotely loaded third-party executable modules/workers, advertising, analytics, session replay or third-party diagnostic SDKs. No tag managers, Crashlytics or remote feature commands. Bundle reviewed dependencies; self-host assets. Minimize direct/transitive dependencies, especially those processing health records, backup plaintext or passwords. Review copied UI code, dependency changes and install/build scripts as application code; FCM approval covers messaging/installation only.
- Enforced CSP: default deny; scripts/workers from self with no unsafe-eval or inline scripts; connect only self and explicitly verified Firebase messaging/installation endpoints; no arbitrary frames/objects, `base-uri 'none'`, `frame-ancestors 'none'`, constrained forms/images/fonts. Start `style-src 'self'`; use Base UI CSP support/nonces or a narrowly reviewed style exception only if measured component behavior needs it. Never weaken script policy for styling. Validate actual SDK traffic, not broad `*.google.com` permissions.
- Commit/enforce lockfiles and frozen installs. Require dependency vulnerability scanning in CI and on a recurring basis, and review manifest/lockfile changes including transitive changes and install scripts. No unreviewed install scripts or globally muted vulnerability checks. Review explicitly scoped exceptions under the approved integration policy.
- Restrict outbound destinations to an explicit service/purpose allowlist for each runtime: browser, service worker, backend and CI. Include required Google sign-in, Firebase/FCM, OAuth and deployment endpoints only for their relevant runtime and operation. Validate exact destinations during integration; no wildcard provider access or arbitrary request forwarding. Browser CSP must constrain non-fetch channels too; Workers require fixed approved outbound calls in code because browser CSP does not govern server fetches. [outbound.json](../../outbound.json) is the inventory: one allowlist per runtime, each destination with its purpose and the ticket that verified it, and what a static check cannot see. `pnpm outbound:check` in `pnpm verify` fails when a runtime's code names a destination outside its allowlist, a listed destination is no longer referenced, or app or package source belongs to no runtime.
- Health records, plaintext backups, backup passwords and decryption keys never leave the device through approved application behavior. Permit only the separately approved minimum reminder instructions and user-controlled encrypted manual export, never raw records or diagnostic copies. Prove this with synthetic egress tests, not merely the absence of an upload endpoint.
- CSP and import restrictions reduce accidental and injected code paths; they do not sandbox trusted bundles or guarantee that malicious code cannot transmit data. No dynamic user HTML. Keep secrets in Worker secret bindings; no service-account key in Vite variables, client bundles or source maps.
- No automatic exception/state uploading. Worker metrics use an allowlist: release ID, static route category, coarse status/error code, duration bucket and aggregate counts. No request bodies, query strings, tokens, user IDs, schedules, detailed text, SQL values, stack context, screenshots or health state. Map caught errors to safe codes locally; never log raw SDK/D1 exceptions.
- Audit Cloudflare request/trace/observability and Firebase reporting defaults before deployment. Disable body/header capture, optional delivery analytics/export and user-level notification dashboards. Test with synthetic sensitive markers and inspect actual network/reporting outputs. Provider-required security metadata is documented separately; it is not permission to collect product analytics.

## Portable encrypted backups

[ADR 0005](../adr/0005-portable-encrypted-backups.md) selects browser Web Crypto with PBKDF2-HMAC-SHA-256 and AES-256-GCM for a small versioned file. This uses established implementations, no bespoke cipher/KDF, and no remote cryptographic processing. It requires a reviewed format and interoperability/failure tests before use. Argon2id is a material memory-hard alternative; its extra WASM/runtime dependency is not justified without validating the native approach against the supported devices and security requirements.

Proposed v1 envelope: magic/version, bounded KDF parameters, random salt of at least 16 bytes, fresh 12-byte GCM IV, ciphertext and 128-bit authentication tag. Authenticate exact serialized header bytes as additional data. Encrypt owner email, export instant, schema version, summary and complete records together; no plaintext email, dates or counts in a file name/header. Use `crypto.getRandomValues`, non-extractable derived keys and no plaintext temporary file. Store no password/key. PBKDF2 export baseline is at least 600,000 iterations; benchmark on the slowest supported iPhone without silently lowering it. Bound imported work factors/file sizes before expensive work; specify those bounds after profiling. Do not auto-trim or otherwise silently transform passwords. [Web Crypto derivation](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey), [GCM parameter requirements](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams), [OWASP KDF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). The latter is password-storage guidance, not certification of this backup format.

Require a fresh online approved identity for restore and compare its canonical email with the authenticated encrypted owner before preview/replacement. Canonicalization must be consistent with provisioning; no plus-address stripping, alias merging or account transfer. Password knowledge alone cannot pass the app's ownership check. A copied file can be decrypted outside the app by someone who knows its password: the approved-email restriction is application authorization, not an independent cryptographic factor. Forgotten passwords and deleted external files have no server recovery path. Inform users that hidden sexual entries are included. Avoid claiming secure memory zeroization in JavaScript; minimize copies and lifetime.

## Notification control and delivery

Reminders remain off until enabled through an intentional gesture. Request permission only then, after installation guidance if needed. Generic wording is the default; detailed text has separate consent. No email reminder fallback, daily phase nudges, invisible background synchronization or local timer alarm promise.

FCM's current [web setup](https://firebase.google.com/docs/cloud-messaging/web/get-started) documents installation-ID registration while some receiving examples still show token APIs. Prefer the documented `register`/`onRegistered` installation-ID path with HTTP v1 `message.fid`; the [migration guide](https://firebase.google.com/docs/cloud-messaging/migrate/tokens-to-fids) distinguishes it from legacy `message.token`. Test the exact pinned SDK/server API together. Keep an internal `MessagingDestination` with kind/version and opaque value; never mix a Firebase installation ID and registration token by assumption or adopt undocumented registration endpoints. Verify reuse of the single PWA worker, foreground/background behavior and notification clicks against the selected version. [Receiving behavior](https://firebase.google.com/docs/cloud-messaging/web/receive-messages).

The client builds a finite replacement schedule from eligible current estimates and preferences. Send only opaque instruction ID, UTC due instant, expiry, device epoch, monotonic schedule revision, and an allowed display template (plus the minimum opted-in detailed parameters). Do not send period history, optional logs, forecast distributions or broad context. Default generic instructions need no period/phase label. Local reminder time and IANA timezone can remain on-device because the server receives concrete instants; no need for server recurrence rules or a timezone/history store.

Proposed operating bounds: at most 16 upcoming instructions, at most 60 days ahead, restricted to the current supported planning episode; deadline 15 minutes after intended due time. These are anti-staleness/resource bounds, not inferred cycle lengths or a promise of 60-day prediction support. Do not roll schedules forward indefinitely when the app is unopened. Expose pending/exhausted schedules honestly. The spec selects useful occasional phase events and lead times within validated prediction scope.

Resolve nonexistent local reminder times by moving forward by the gap; resolve repeated times to the earlier occurrence, sending once. Use Temporal's explicit compatible disambiguation and test it. On foreground/resume compare zone/time/preference and data revision, then replace the schedule. Travel while the app is closed cannot change server instants until it reconnects. Never change historical calendar dates to adjust reminder times.

Registration/handover protocol:

1. After consent, obtain a supported destination and random app device ID. API returns current device epoch and revision; use compare-and-swap for updates. Token/FID changes update routing without duplicating schedules. Check permission/registration on resume and handle provider invalidation, not just a refresh callback.
2. If another device is active, require explicit handover. In one D1 transaction advance the account device epoch, replace destination and invalidate all prior instructions. An old device cannot reclaim ownership through routine reconciliation; it must request a new confirmed handover.
3. Replace the full finite schedule atomically with an expected revision and request-id deduplication. Retrying the same operation returns the same acknowledgement; older revisions fail without changing state. Client drops stale responses and reconciles its newest local intent.
4. Corrections, pause/context/settings changes, restore and timezone changes mark pending replacements. Sign-out cancels pending delivery but preserves local preferences; sign-in resumes only after current eligibility and explicit latest device state are checked. Delete removes routing/schedules without removing allowlist access.

Worker sends using FCM HTTP v1 and a least-privilege Google service account. Use an established OAuth/JWT implementation compatible with Workers; cache short-lived access credentials in memory only. No Firebase Admin SDK runtime assumption. [Server authorization](https://firebase.google.com/docs/cloud-messaging/send/v1-api).

Cron scans indexed due rows, atomically claims work using status/revision/device epoch and a short lease, and rechecks eligibility immediately before send. Persist retry state so overlapping invocations and restarts do not reset it. D1 [batch transactions](https://developers.cloudflare.com/d1/worker-api/d1-database/) support atomic replacement/claims, but a zero-row conditional update must not permit later batch statements to mutate state: guard every dependent statement with the same epoch/revision predicate and verify results.

Retry transient failures with jittered exponential backoff, obey Retry-After and the deadline, minimum 60 seconds for throttling, maximum five attempts per instruction. Invalid destination disables routing and removes its remaining instructions; permanent request/configuration errors fail safely and produce only a coarse operator alert. [FCM retry guidance](https://firebase.google.com/docs/cloud-messaging/scale-fcm), [registration lifecycle](https://firebase.google.com/docs/cloud-messaging/manage-tokens).

FCM acceptance is not confirmed display. A network timeout after acceptance or a crash before storing success can duplicate delivery. Use a stable notification tag/instruction ID and short-lived local deduplication; no exactly-once claim. Ensure one display path, not automatic notification plus a second manual display. Verify push TTL no greater than remaining deadline; do not inherit the provider's long default. Every delivered push produces a visible notification as iOS requires. Expired/in-flight pushes cannot reliably be recalled after server deletion; show generic visible text if a locally known stale instruction must still be surfaced. Detailed messages already accepted by the provider may still reveal opted-in content. [FCM message lifetime](https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan), [accepted WebKit platform evidence](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).

Use a fixed same-origin notification click route that opens the app normally. Signed-out users remain signed out; clicks do not carry record IDs or bypass local ownership. Payloads are data to validate, never executable routes or commands. FCM transport is [not automatically end-to-end encrypted](https://firebase.google.com/docs/cloud-messaging/encryption); Google/platform push services may process the opted-in payload. No encrypted-cloud-history scheme is introduced to solve notification presentation.

## Backend data, access and retention

Keep the API limited to explicit sign-in/session status/logout, current reminder-device status, registration/confirmed handover, revisioned full schedule replacement, pause, and deletion/cleanup acknowledgement. Normal requests use the authenticated account; cleanup requests use their narrow issued capability. No generic record CRUD, health search, arbitrary payload forwarding, arbitrary callback URL or diagnostic-upload endpoint exists. Error/status responses must not expose another account’s destination or metadata.

One D1 database is sufficient. Use prepared statements, foreign keys/unique constraints, indexed due/expiry columns, small immutable migrations, and primary-consistent control reads. Do not introduce read replicas or asynchronous KV authorization. UTC Cron is a periodic wake-up, not an exact-time guarantee; scan all unexpired due work after delays. [Cron semantics](https://developers.cloudflare.com/workers/configuration/cron-triggers/).

| Data | Fields / authorized access | Proposed live retention |
| --- | --- | --- |
| Account eligibility | Opaque account ID, canonical allowlisted email, bound Google subject, enabled flag; auth Worker and deployment administrator | Until access is removed; Delete tracking data preserves it |
| API sessions | Hashed opaque session ID, account, expiry; auth/API Worker | 7 days maximum; delete on acknowledged sign-out/revocation, sweep expired within one hour |
| Reminder route | Account, random device ID/epoch, destination kind/value, last registration; API/scheduler only | Active use only, hard lease 61 days after last authorized refresh; remove on deletion or handover. Sign-out pauses by removing queued instructions; keep no sensitive server preference history |
| Instructions | ID, account/epoch/revision, due/expiry, bounded template parameters, attempts/lease | Future valid instructions only; remove delivered/canceled/replaced instructions promptly and terminal rows within one hour; no historical schedule archive |
| Control metadata | Current epoch/revision, hashed narrow cleanup capability, request deduplication ID/result | While active routing exists; dedupe receipts at most 24 hours; cleanup revocation state at most 61 days after last route refresh, then expire. No schedule details in receipts |
| Local pending cleanup | Action, opaque epoch, scoped secret, acknowledgement/expiry; control database/coordinator only | Remove after acknowledgement; otherwise retry while eligible, at most 61 days, then retain only non-secret unresolved status until next online verification |
| Application operations | Release/static code/status/duration buckets/aggregate failures, no identifiers or health-bearing fields | Seven days maximum for safe operational events; no per-user reminder monitoring |

Cleanup capabilities authorize only pause/delete/revoke for the issued account/device epoch, never reads, schedule creation, handover or renewed access. Store only their hashes server-side. Permit idempotent cleanup without a live user session so offline sign-out/deletion can finish after session expiry. Strictly constrain the operation and rate limit it; no CORS credential delegation. Revoked/old-device capabilities cannot affect the new device epoch. Local deletion retains only this control data, not erased records. On reconnect drain cleanup before resuming anything. Beyond capability expiry, require online account verification; never mark an unacknowledged action complete solely because time elapsed.

The scheduler refuses expired route leases even if cleanup is delayed. Expiry sweeper runs with Cron; alert on its failure using aggregate counts. Replaced routes lose their destination in the same transaction. Default application-level telemetry contains no emails, destinations or payloads. D1 readers inherently can inspect retained reminder metadata: restrict console/export privileges to the deployment administrator, require MFA, audit changes, and offer no support/admin read UI. Workers need only their bindings; the Google service account has send permission, not broad Firebase/Google ownership. Developer/test credentials cannot access production D1 or push destinations.

Live deletion is not instant provider erasure. D1 Time Travel is [always enabled for seven days on Free and 30 days on Paid](https://developers.cloudflare.com/d1/reference/time-travel/); do not export additional database backups. A restored server database must start with delivery disabled, invalidate routes/sessions and require fresh device reconciliation to prevent resurrected schedules. Firebase documents [installation-ID removal from live/backups within 180 days after a deletion call](https://firebase.google.com/support/privacy). Deleting a messaging token is not proof of installation-ID deletion. [Installation deletion mechanisms](https://firebase.google.com/docs/projects/manage-installations) require validation for browser loss/handover as well as client-initiated cleanup. Document API acceptance and provider retention separately; no false immediate-erasure claim.

Before server release, inventory Google sign-in records, Cloudflare security/request metadata, Firebase service data and downstream platform retention. Choose the shortest supported settings, disable optional exports and record exact provider-controlled exceptions and deletion procedures. Unknown provider bounds are gate R1, not a promise of the application's seven-day log limit. Product review is required if the supported bounds materially conflict with approved deletion/privacy behavior.

## PWA lifecycle and deployment

One HTTPS production origin owns manifest identity/scope/start URL, local data and one root worker. Keep origin/manifest identity stable across releases. Use standalone display, appropriate icons and safe-area layout; validate install instructions and external auth navigation returning to the same installed context. General iPhone push feasibility is settled; minimum supported OS/browser builds remain a tested release matrix, not a guessed version from a browser feature table.

Precache the complete static offline shell, needed routes/chunks, icons and local fonts, with revisioned assets. Navigation fallback applies only to app routes; never `/api`, authentication callbacks or provider requests. API/auth/push/backup results are network-only and never cached by the worker or shared CDN. Cache entries contain no local health records. Report offline readiness only after the worker controls the app and required assets are present.

Use a waiting-worker update prompt. Commit active edits, offer backup before consequential storage upgrades, quiesce tabs and then activate/reload deliberately. No unconditional auto-reload, `skipWaiting` or immediate cache deletion while an old tab still needs its chunks. Handle blocked upgrades and interrupted precaches. New code must understand every supported old schema before opening it. Static assets use content hashes/immutable caching; HTML, worker and version checks revalidate. Preserve old assets for supported clients and deploy compatible backend contracts before new clients. UI rollback after a schema upgrade requires compatibility; never blindly roll old code onto newer data.

Foreground startup/resume checks for updates and reconciles pending operations when authorized. Do not depend on periodic background sync, timers, or service-worker memory for critical tasks. Network loss never prevents committing valid local tracking commands. Diagnose install/cache/storage failures locally with actionable, non-sensitive feedback.

Use separate development and production environments, each with its own Worker, D1 database, Access policy and Firebase project; remote development doubles as staging, is deployed only by CI from `main`, and never receives real health fixtures or production destinations ([ADR 0009](../adr/0009-two-remote-environments.md)). Protect source and build/deployment configuration through a `main` ruleset (no force push or deletion, restricted pushers) that requires a pull request and the `Merge check` status check, with `pnpm verify` in CI on every pull request and every push to `main` ([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)). Restrict production publisher rights, require publisher MFA, use least-privilege deployment credentials/protected environments, and deny production secrets to untrusted PR jobs. Pin build tooling/CI actions, review executable install/build scripts, and deploy the checked immutable artifact tied to the verified commit. Restrict or disable direct dashboard edits and alternate publishing paths; audit production changes. No remote script injection/Cloudflare page modification features on the app origin. Document and rehearse deployment rollback/data compatibility. These are mandatory controls to implement, not claims of existing pipeline protection; they do not require human approval of every routine gated integration.

At the initial scale, infrastructure should remain small: static hosting, one Worker, one D1, Cron, Access and FCM. Workers Paid currently has a [US$5 monthly minimum](https://developers.cloudflare.com/workers/platform/pricing/); D1 is [metered by rows/storage](https://developers.cloudflare.com/d1/platform/pricing/). Free may suffice for proof work; choose production plan by tested CPU/cron limits and operational needs. A minute cron is roughly 43,200 invocations per 30 days; index scans and batch bounded work. Domain, Access entitlement and provider billing are separate checks. Set usage alerts and limits; do not promise zero cost or introduce more services for two initial users.

## Repository and dependency direction

Proposed layout only; nothing is scaffolded:

```text
apps/web/src/
  app/                 composition, routing, access state
  features/            today, calendar, insights, logging, settings
  ui/                  owned accessible primitives and visual tokens
  api/                 typed client for the Worker operations
  local/               Dexie, migrations, commands, projections
  backup/              versioned on-device file handling
  reminders/           client planning/reconciliation, FCM adapter
  pwa/                 custom worker and update coordination
apps/api/src/
  auth/                Access proof, sessions, eligibility
  reminders/           lifecycle, D1 statements, cron and FCM transport
  operations/          safe metrics and expiry
packages/domain/       date values, observations, summaries, prediction policy
packages/contracts/    small versioned server-control schemas and the app route paths only
tests/                 cross-layer fixtures and end-to-end scenarios
docs/architecture/     this execution handoff
docs/adr/              consequential decisions
```

Use one pnpm workspace without a separate build orchestrator. Web imports domain/contracts; API imports only contracts, never domain prediction or local/backup code. Domain imports no React, Dexie, browser, network, Zod transport schema or SDK. Domain validators check user commands and records; Zod checks only untrusted transport and files, from `packages/contracts` or the backup module ([ADR 0011](../adr/0011-one-way-at-each-boundary.md)). Contracts must not become an omnibus health schema shared with the backend. Within web, feature views call local command/query interfaces; only the reminder adapter can send approved instructions. Worker bundles must exclude health-domain code. No generic dependency injection framework or pluggable storage abstraction for a single adapter. Introduce seams where clock, storage, file or delivery behavior actually varies in tests/runtime.

`eslint.config.js` enforces these rules over the paths above, whether or not a folder exists yet, and `scripts/eslint-boundaries.test.ts` fails if a rule stops firing. Paths it relies on:

- Domain may import only its own modules and `temporal-polyfill`; its tests may also import `vitest` and `fast-check`. Domain code outside tests and `test-support/` uses no `Date` global and no `getTime`/`valueOf` arithmetic. No domain file, tests included, reads `Temporal.Now`, `Math.random` or `performance.now`.
- Only `packages/domain/src/calendar-date.ts` casts to `CalendarDate`; `apps/**` and the rest of `packages/**`, tests included, get one from a domain function.
- Web code outside `local/`, feature views, `backup/` and the app shell included, imports local commands and queries from the `local/` root only, never a deeper `local/` path or Dexie. Component tests (`*.test.tsx`) may also import `local/test-support/` to run a view over fake IndexedDB ([ADR 0011](../adr/0011-one-way-at-each-boundary.md)).
- In `apps/web/src/**`, only `*.test.ts`, `*.test.tsx` and `test-support/` files import a `test-support/` module or a test package: `@testing-library/*`, `@playwright/test`, `axe-core`, `fake-indexeddb`, `fast-check`, `jsdom` or `vitest`. The rule does not see a dynamic `import()`.
- In `apps/web/src/**`, only `local/` uses `localStorage`, `sessionStorage`, `indexedDB` or `document.cookie`; only `local/` and `pwa/` use `caches`; only `api/` and `pwa/` call `fetch`; and nothing uses `XMLHttpRequest`, `WebSocket`, `EventSource` or `navigator.sendBeacon`.
- In `apps/api/src/**`, only `store/` reads `env.DB`, and only `http/route.ts` reads request bodies and builds responses ([ADR 0011](../adr/0011-one-way-at-each-boundary.md)).
- Code in `apps/**`, tests included, reads no real clock or randomness outside the composition roots `apps/web/src/local/local-store.ts` and `apps/api/src/index.ts`; `apps/**` and `packages/**` use no `console`; and a `switch` on a union handles every member without a `default` standing in.
- Test files may not skip, focus, conditionally run or expect the failure of a test, use a snapshot matcher, leave a test without an assertion (`expect`, `expectTypeOf`, or the `expectBlocked`/`expectAllowed` guardrail helpers), assert conditionally or outside a test, or repeat a title (`@vitest/eslint-plugin`). Playwright files in `apps/web/browser-tests/` may not use `skip`, `fixme`, `fail`, `only` or a snapshot or screenshot matcher; `page.screenshot()` is allowed.
- Web code outside `reminders/` imports the coordinator from the `reminders/` root only. It never imports `firebase`, so the FCM adapter stays inside `reminders/`. Reminder-instruction schemas live at `@bloom/contracts/reminders`, so only `reminders/` and the API can import them.
- Deep imports through any folder named `local` or `reminders` count as reaching those internals, so web code uses neither name for another folder.

## Quality, validation and release gates

Create a future `pnpm verify` entry point shared by CI: frozen install, formatting, strict type checking, targeted type-aware lint, unused-code/dependency checks, import restrictions, relevant tests, production build and artifact/privacy checks. No tools are configured by this review. Ban comments by default with the approved legal/tool/essential-constraint exceptions; enforce mechanically where sound and review the remainder. No coverage percentage, file-size or comment quota.

`pnpm lint` fails on any comment in a TS or TSX file, `scripts/` included, through the `bloom/no-comments` rule in `scripts/eslint/no-comments.ts`; `scripts/eslint-no-comments.test.ts` fails if it stops firing. The declared exceptions are the whole list, with no folder exemption or per-file disable:

- `eslint-disable`, `eslint-disable-line` and `eslint-disable-next-line` naming the rules they disable, other than `bloom/no-comments`, with a reason after ` -- `; `eslint-enable`.
- `@ts-expect-error` followed by its reason.
- A legal header before any code: `SPDX-License-Identifier:`, `Copyright ` or `@license `.
- `CONSTRAINT: <text>` for a rare essential constraint the code cannot express.

A block or same-line disable of `bloom/no-comments` suppresses the rule's own report, so review catches that one.

Integrate only through a pull request that a Mergify merge queue squash-merges ([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)): `pnpm verify` green locally before every push, CI runs it on every pull request and every push to `main` (a diff in [Markdown mode](../agents/verify-modes.md) needs only `pnpm verify:markdown` and the matching CI job before it merges), the maintainer approves the PR's head commit with `pnpm pr:approve`, and the queue merges once `Merge check` passes. A ruleset requires the PR and `Merge check` and rejects force pushes and deletion of `main`; a red `main` is fixed forward first. Check actual repository plan/capabilities during tooling work; local hooks are not enforcement. No scripts that skip or weaken gates (`--no-verify`, force push to `main`, pushing without a green verify); a rebased PR branch is pushed with a lease on its last head. Pin Node/pnpm/tool versions when implementing. Security/dependency updates follow the same push path and gates; prioritize exploitable shipping-code issues, record justified temporary exceptions rather than muting audit failures globally. Review copied shadcn changes manually. Update SW/client/backend/schema compatibility as a coordinated release.

| Gate | Required evidence and owner of next work | Blocks |
| --- | --- | --- |
| T1: trusted-code controls | Trust model accepted in ADR 0004. Prove minimal reviewed dependency inventory, no prohibited scripts/SDKs, lockfile/frozen installs, vulnerability scans/change review, enforced CSP, runtime-specific outbound allowlists, protected build/deployment and synthetic no-health/secret-egress tests | Security implementation acceptance and production release; no pending product trust decision |
| P1: prediction | Output-specific cited method, eligibility/uncertainty/resumption and regressions; no uncited numeric rules. Implementer records the policy; product owner approves | Enabling each output and its reminders; complete MVP release includes fertility/phase |
| L1: local integrity | Vitest command invariants/property tests; browser IndexedDB transactions, blocked upgrades, failures, revisions and cross-tab account isolation; migrations from every supported schema | Local writes, migration and restore release |
| B1: backup | Format review; known-answer primitive/interoperability tests using standard libraries, tamper/wrong-password/owner/version/size failure tests, all-field/hidden-entry round trips and real-iPhone file export/import; no network secrets | Backup/restore release |
| A1: auth | Installed-iPhone Google sign-in round trip, stable owner, account switch, explicit post-sign-out online reopening, expired online session while offline, CSRF/authorization negatives and pending cleanup after expiry | Access/session release |
| N1: push integration | One worker + pinned supported FCM registration/send pair, real iPhone foreground/background/closed app, permission denial/revocation, refreshed destination, no duplicate display and no sensitive SDK diagnostics | Push implementation choice; not general iOS feasibility |
| N2: lifecycle | D1 concurrent claim/replacement races, duplicate/out-of-order requests, timeout-after-acceptance, retries/deadlines, handover, restore, offline sign-out/delete, provider invalidation and DST/travel | Reminder release |
| R1: retention | Measured sweeps, least-privilege roles, provider retention inventory including D1 recovery and FID deletion; no health-bearing logs; disaster restore cannot reactivate schedules | Any production server persistence |
| W1: PWA durability/update | Real installed iPhone cold start offline, all routes/logging, quota/storage denial/loss, update during drafts and open old tabs, failed migration/activation and file restore | Offline/update release |
| U1: accessibility/design | Reviewed concepts and product-owner visual review at the primary visual viewport; automated axe, keyboard/focus, names/announcements, contrast, touch, reduced-motion and grayscale non-color checks on real states; manual accessibility evidence not required | Affected UI integration/release |
| O1: operations | CI gate violations demonstrably fail; protected `main` (ruleset plus verify on every push), secret/dependency checks, synthetic privacy egress tests, safe alerts, expiry failure drill and deployment rollback | Production release |

Use fast-check for valid/invalid date arithmetic, inclusive spans, selection exclusivity, missing/explicit distinctions, optional-log forecast noninterference and import round trips. Vitest integration tests exercise public command behavior with a test IDB adapter where useful, then confirm browser-specific semantics in Playwright. Run Worker/D1 tests in Cloudflare's supported local test environment and the remote development environment for real SQL/cron/auth behavior. Inject clock/provider responses for deterministic races; avoid testing mocks instead of transaction predicates.

Playwright covers the approved journeys and failure states using synthetic data; traces/screenshots are test-only and never collected from production users. Inspect storage and network egress to verify local-only history, same-owner access and on-device backup processing. Accessibility is verified by automated checks; the real-device evidence below serves the platform gates, not accessibility. Record exact iPhone model, OS/build, installed context, app release and result; test current supported iOS plus the declared minimum on hardware, including offline relaunch and closed-app push. Simulator/desktop tests do not satisfy those gates.

Record performance baselines on the slowest supported physical iPhone: cold/offline start, routine committed logging, calendar navigation, migration and backup cost at a representative large history. Set measurable budgets during specification from those measurements, then gate regressions; do not invent user-volume or latency requirements. Monitor only synthetic endpoint availability, safe aggregate failures, cron/expiry freshness and cost. No user-health troubleshooting upload exists.

## Specification readiness

The architecture is ready for `/to-spec`. The product trust decision is accepted and discovery privacy wording is explicitly reconciled in ADR 0004 and the current discovery documents; no trust-model product question remains open. Technical gates remain unpassed and must become observable acceptance contracts, not claims of production readiness. Carry T1 controls and the narrow auth/storage/push integration evidence into the spec, then define domain/prediction acceptance, persistence/recovery transactions and reminder races before their dependent implementation/release. Prediction evidence, real-iPhone behavior, backup integrity and provider retention remain material gates. Do not choose an algorithm because scaffolding expects a date or turn a proof failure into hidden scope reduction. No new tickets, implementation, dependencies, scaffolding or tooling configuration were created in this review/update.
