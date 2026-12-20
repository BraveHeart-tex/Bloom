# Client-generated schedules and bounded server push delivery

Status: recommended, 2026-12-20. Approved FCM/Cloudflare direction is retained; the code/release trust model is accepted in ADR 0004. Exact SDK/API pairing, security-control evidence and lifecycle/retention tests remain gates.

## Requirement

Health calculations remain local while closed-app phone reminders use the approved server metadata allowance. Reminders are off by default, generic unless details are opted into, occasional for phases, timezone-aware after client updates, and controlled by one active device. Sign-out/pause/delete/handover must invalidate future delivery without promising offline immediate cancellation.

## Decision

The client submits a finite replacement list of eligible upcoming instructions, with opaque IDs, UTC due/expiry, device epoch and schedule revision. Generic instructions need no health category. Keep local clock/zone and full preferences on-device; the server needs concrete instants and the minimum allowed payload. No server prediction, health-history recurrence engine or unbounded schedule extension.

Use Cloudflare Worker UTC minute Cron with indexed D1 scans, conditional claims, short leases and bounded retry state. Atomic compare-and-swap replacements and explicit device handover prevent stale clients from reclaiming routing. Send via FCM HTTP v1 using a narrowly authorized service account. One custom PWA worker coordinates caching and visible push handling.

Propose 60-day scheduling horizon, 16 pending instructions, 15-minute delivery deadline and at most five transient attempts. These are operational bounds, not biological rules or delivery guarantees. Follow provider retry limits/Retry-After. Expired work is dropped, not replayed later. Stable IDs/tags reduce duplicate display; exactly-once receipt/display is not promised.

## Evidence and alternatives

[Cloudflare Cron](https://developers.cloudflare.com/workers/configuration/cron-triggers/) supplies UTC wake-ups and [D1 batches](https://developers.cloudflare.com/d1/worker-api/d1-database/) transactional changes. Durable Objects/Queues add coordination/infrastructure without a demonstrated need at this scale. Local service-worker timers are not durable alarms.

[FCM web setup](https://firebase.google.com/docs/cloud-messaging/web/get-started) and its [migration guidance](https://firebase.google.com/docs/cloud-messaging/migrate/tokens-to-fids) must be paired with the selected supported server API; do not equate installation IDs with legacy registration tokens. [Message lifetimes](https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan) and [retry behavior](https://firebase.google.com/docs/cloud-messaging/scale-fcm) need explicit configuration. iOS feasibility evidence is already accepted; tests concern this implementation.

Direct Web Push is a contingency requiring review if FCM presents a proven blocker, not a reason to reopen settled platform selection. More precise scheduling cannot guarantee OS display time.

## Risks, retention and validation

Timing/detailed payloads reveal sensitive metadata to server/providers. TLS is not automatic end-to-end encryption. Offline corrections cannot reach the server; accepted pushes cannot reliably be retracted. A crash/timeout between provider acceptance and D1 acknowledgement can duplicate a send. Device handover neither transfers nor remotely erases history.

Live instructions are removed on success/cancel/replacement, with terminal rows purged within one hour; route/control leases expire within 61 days of last authorized refresh. No delivered schedule archive. Offline cleanup retains only scoped cancellation/deletion state. D1 Time Travel and Firebase installation deletion have distinct provider retention, documented in the [architecture retention policy](../architecture/README.md#backend-data-access-and-retention). Provider expiry is not an immediate-erasure promise.

Validate N1/N2/R1: pinned SDK/HTTP pair and single worker, real iPhone states, epoch/revision races, retries/ambiguous success, offline sign-out/delete, restore, zone/DST changes, invalid destinations, privacy-safe diagnostics, provider deletion and disaster restore. Notification code must satisfy the mandatory controls in accepted [ADR 0004](0004-access-and-browser-trust.md); trust approval does not substitute for implementation/privacy validation.
