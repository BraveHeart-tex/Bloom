# Server API, scheduler and retention

### Server API contract

Operations (all JSON over `POST`, strict schemas, body-size limits, rate limits, same-origin Origin/CSRF checks, `no-store` on sensitive responses, safe error codes only, never another account's data):

| Operation | Auth | Contract |
| --- | --- | --- |
| Sign-in start | None | Store `state`, `nonce` and the PKCE verifier in a short-lived HttpOnly cookie; redirect to Google |
| Sign-in callback | Google authorization code and the sign-in cookie | Verify `state`, exchange the code, verify the ID token and eligibility, create the session, clear the sign-in cookie; redirect to a fixed app route |
| Session status | Session | Return state, account ID and canonical email; never lifts a local fence |
| Sign-out | Session or cleanup capability | Revoke session; pause reminders (remove queued instructions); idempotent |
| Reminder device status | Session | Current device epoch, revision, whether this device is active |
| Register destination | Session | Random device ID + destination (kind/version/opaque value); returns epoch/revision; destination change updates routing without duplicating schedules |
| Confirm handover | Session | One D1 transaction: advance epoch, replace destination, invalidate prior instructions; old device cannot reclaim without a new confirmed handover |
| Replace schedule | Session | Full finite list with expected revision, device epoch and request ID; atomic compare-and-swap; same request ID returns same acknowledgement; older revision fails without change |
| Pause | Session or cleanup capability | Remove queued instructions; keep route |
| Delete reminder data | Session or cleanup capability | Remove route, instructions and control metadata; keep eligibility; idempotent acknowledgement |

Sign-in start (`/api/auth/start`) and callback (`/api/auth/callback`) are the only operations reached by page navigation (`GET`) instead of JSON. `state`, `nonce` and PKCE protect them in place of the Origin check. They accept no return address from the request. A completed sign-in redirects to `/`. A failed one creates no session, keeps the browser's earlier one, clears the sign-in cookie and redirects to `/?sign-in=refused` when Google proved an identity that is not eligible, or `/?sign-in=failed` for anything else.

Session status (`/api/session/status`) and sign-out (`/api/session/sign-out`) take an empty JSON object. Status answers `signed-in` with the account ID and canonical email, `signed-out`, or `revoked` for a live session whose account lost access. A failed JSON operation answers `{ "error": "<code>" }`.

Instruction fields only: opaque ID, account, device epoch, schedule revision, UTC due instant, UTC expiry, template ID, bounded template parameters, attempt count, lease. No period history, observations, forecast distributions, broad context, preferences, local time or zone.

Cleanup capability: issued with registration/session, stored hashed, authorizes only pause/delete/revoke for its account and epoch, never reads, creation, handover or renewed access; revoked or old-epoch capabilities cannot affect a newer epoch; no CORS credential delegation; rate limited; expires per retention table.

No generic record CRUD, health search, arbitrary forwarding, caller-supplied callback URL or diagnostic upload endpoint. Alternate Workers/preview routes that bypass the entry point are disabled.

### Scheduler and delivery

- UTC Cron every minute scans indexed unexpired due rows (catching up after delays), atomically claims with status/revision/epoch predicate and short lease, rechecks eligibility (route lease, epoch, revision, expiry) before send. Every dependent statement in a batch carries the same predicate; zero-row results are verified.
- Send via FCM HTTP v1 with a least-privilege service account through an established Workers-compatible OAuth/JWT implementation; access tokens cached in memory only. Destination kind selects `fid` versus token by tested pairing (N1); never mixed by assumption.
- TTL ≤ remaining deadline. Retry transient failures with jittered exponential backoff, honoring Retry-After, ≥ 60 s for throttling, ≤ 5 attempts, never past the deadline. Expired work is dropped. Invalid destination disables routing and removes remaining instructions. Permanent errors fail safely with a coarse operator alert.
- Duplicates are possible after timeout-after-acceptance; stable notification tag = instruction ID plus short-lived local dedupe; single display path. No exactly-once claim.
- Service worker shows a visible notification for every push, validates payload as data, opens the fixed same-origin Today route on click; signed-out state is respected. If a locally known stale instruction must still display, use generic text.

### Retention and operator access

Implement the [architecture retention table](../architecture/README.md#backend-data-access-and-retention) as the proposed policy: sessions ≤ 7 days (expired swept within 1 h); instructions removed on success/cancel/replace, terminal rows purged within 1 h; route/control leases expire within 61 days of last authorized refresh; dedupe receipts ≤ 24 h; safe operational events ≤ 7 days; no schedule archive. Sweeper runs on Cron with failure alerting. Restored server database starts with delivery disabled and invalidates routes/sessions. D1 console/export restricted to the MFA-protected deployment administrator; no support/admin read UI. Provider-side retention (Access logs, Cloudflare metadata, D1 Time Travel, Firebase installation deletion) is inventoried under R1 and never presented as immediate erasure.
