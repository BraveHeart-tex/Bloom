# Engineering rules

### Modules and dependency direction

Follow the [architecture's proposed workspace layout and import rules](../architecture/README.md#repository-and-dependency-direction). Deep modules with small interfaces:

| Module | Responsibility | Interface (behavioral) |
| --- | --- | --- |
| Domain | Calendar dates, record validation, descriptive summaries, prediction evaluation, reminder planning (pure) | Value constructors/validators, summary functions, `evaluate predictions`, `plan reminders`; explicit inputs only, no ambient clock |
| Local store | Account databases, migrations, commands, projections, control database | [Commands](local-data.md#local-commands-and-their-contracts), reactive projections per screen, open/close account, sign-out fence |
| Backup | Envelope encode/decode, encryption, import validation/migration, preview | `export(password) -> file`, `inspect(file, password, identity) -> preview`, `replace(preview) -> result` through local commands |
| Access | Sign-in, session status, offline-access state, sign-out, account switch | [Access state machine](access.md#access-and-session-contract) |
| Reminder coordinator | Turns current forecasts and preferences into instructions, reconciles with the server, FCM adapter, pending cleanup | `reconcile()`, registration/handover, status projection |
| PWA worker | Precache, navigation fallback, update coordination, push display, notification click | Messages to/from the page; no health data |
| Feature views | Today, Calendar, Insights, logging, Settings, onboarding | Compose projections and commands only; never write tables |
| API Worker | Auth/session, eligibility, reminder lifecycle, D1, Cron scheduler, FCM HTTP v1 transport, safe metrics, expiry | [HTTP operations](server.md#server-api-contract) and [Cron handler](server.md#scheduler-and-delivery) |
| Contracts | Versioned, small server-control schemas and the app route paths, shared by web and API | Request/response schemas and route paths only; never health records |

Dependency rules (enforced by lint import restrictions): domain imports no React, Dexie, browser, network, transport schema or SDK; API imports contracts only, never domain, local or backup; feature views call local command/query interfaces only; only the reminder coordinator may send instructions; the Worker bundle contains no health-domain code, which `pnpm bundle:check` enforces on the built Worker from the bundler's metadata, so a transitive or re-exported import is caught too. The same check fails when the built web app or service worker contains a test prediction policy, found by the `test-policy-` ID prefix that the policy type requires of every policy that does not ship. No generic repository, DI framework, global state store or pluggable storage abstraction.

### Privacy, security and trusted-code controls

Implement every mandatory control in [ADR 0004](../adr/0004-access-and-browser-trust.md#mandatory-security-requirements) and the [architecture security policy](../architecture/README.md#authentication-local-access-and-security). In summary, acceptance requires: no remote third-party executable code or prohibited SDKs; minimal reviewed, pinned, self-hosted dependencies with documented purpose; frozen installs, lockfile review, CI and recurring vulnerability scans with no global muting; enforced CSP (default deny, scripts/workers self only, no unsafe-eval/inline scripts, connect self plus verified Firebase endpoints, `base-uri 'none'`, `frame-ancestors 'none'`, constrained forms/images/fonts, `style-src 'self'` unless a measured, reviewed exception); per-runtime outbound allowlists (browser, service worker, Worker, CI); secrets only in Worker bindings; HTTPS/HSTS. `pnpm artifact:check` enforces the no-remote-script, prohibited-SDK and no-secret rules on the built artifact in `pnpm verify`. `pnpm outbound:check` enforces the per-runtime allowlists in [outbound.json](../../outbound.json) on first-party source in `pnpm verify`.

Diagnostics: no automatic exception or state upload. Worker metrics allowlist only: release ID, static route category, coarse status/error code, duration bucket, aggregate counts. Client maps errors to safe local codes. Provider body/header capture, delivery analytics and user-level dashboards disabled and verified with synthetic markers.

Physical-device limitation and residual trust risks are disclosed in-app (Settings/privacy) in plain language, without claiming encryption or device protection.

### Engineering standards carried forward

- Production quality despite small audience.
- `pnpm verify` is the single verification entry point reused by CI: frozen install, formatting, strict type check, type-aware lint, unused code/dependency checks, import restrictions, tests, production build, artifact/privacy checks.
- `pnpm check:quick` and the browser spec that covers the change pass locally before every push. `pnpm verify` runs in CI on every pull request and every push to `main`, except that a diff in [Markdown mode](../agents/verify-modes.md) needs only the `Markdown checks` job before it merges. A full local run is not required, because CI runs every step and gates the merge ([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)); a red `main` is fixed forward; no agent weakens a check to make a change pass; guardrail changes are explicitly scoped, justified, and merged only after the maintainer approves the diff.
- No code comments by default (exceptions: legal/tool metadata, rare essential non-obvious constraints); enforced mechanically where sound plus review. No coverage, file-size or comment quotas.
- Routine approved work integrates only through a pull request that the merge queue squash-merges once the maintainer has approved its head commit with `pnpm pr:approve` and `Merge check` passes ([ADR 0010](../adr/0010-pr-only-integration-through-a-merge-queue.md)); no bypass scripts, `--no-verify` or force pushes to `main`. A rebased PR branch is pushed with a lease on its last head (`pnpm pr:rebase`).
- Pin Node, pnpm and tool versions; dependency additions documented and reviewed; copied shadcn code reviewed as application code.
- No personal health data or secret values in fixtures, examples, traces or screenshots; synthetic data only.
