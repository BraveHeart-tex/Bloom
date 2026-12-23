# Access, session and deletion

### Access and session contract

Mechanism per [ADR 0004](../adr/0004-access-and-browser-trust.md): Cloudflare Access email OTP on the explicit sign-in path, Worker verification of the Access assertion (signature, issuer, audience, expiry, identity) with an established JWT library, then an opaque application session cookie (Secure, HttpOnly, SameSite) with 24-hour server expiry and a hashed session ID in D1. One reviewed allowlist definition provisions both Access and Worker eligibility; disagreement denies. Exact-address canonicalization consistent between provisioning, sign-in and backup ownership; no alias merging or plus-address stripping.

Client access states (one per account on the device):

| State | Allowed | Transitions |
| --- | --- | --- |
| No local access | Sign-in only | Successful online sign-in → Local access granted |
| Local access granted, session valid | Local history; reminder API operations | Session expiry → Local access, session expired; sign-out → Signed out; revocation learned → Revoked |
| Local access granted, session expired | Local history offline; remote operations wait | New sign-in → session valid; sign-out → Signed out |
| Signed out (fenced) | No health display, reads or writes for that account | New explicit online sign-in by the same email → granted |
| Revoked | No access; local data retained until Delete or same-account reapproval | Reapproval and sign-in → granted |

Sign-out sequence: set the durable fence and broadcast to all tabs; fail in-flight commands with `fenced`; clear projections, drafts and undo; queue server pause and session revocation (with cleanup capability if the session has expired); visit Access logout when online. A cookie, cached response or late `/session` result cannot lift the fence; only completion of a new explicit sign-in can. On reconnect, pending sign-out/cleanup drains before any resume or registration. A different approved email signing in gets its own database and never sees another account's projections.

Remote revocation of a fully offline copy is not promised. No local at-rest encryption is claimed as an access barrier.

### Deletion contract

Delete tracking data: confirmation dialog stating what is erased (local history, settings, reminder records), what is kept (approved access, external backup files), and, if offline or not yet acknowledged, that already scheduled reminders may arrive until server deletion completes. **(approved spec choice)** The dialog offers an optional backup export first. One transaction clears health stores, settings, forecast snapshot, undo and reminder intent, advances dataset generation, and records minimal pending remote cleanup (action, device epoch, scoped cleanup capability, expiry) in the control database. UI memory and other tabs' subscriptions are cleared. Local deletion and remote deletion are shown as separate states; remote is "pending" until the server acknowledges. Forensic erasure is not promised.
