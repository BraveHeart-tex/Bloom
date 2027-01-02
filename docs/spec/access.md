# Access, session and deletion

### Access and session contract

Mechanism per [ADR 0004](../adr/0004-access-and-browser-trust.md): Google sign-in on the explicit sign-in path, run by the Worker as an authorization code flow with PKCE, `state` and a single-use `nonce`. The Worker verifies the ID token (signature, issuer, audience, expiry, nonce) with an established JWT library, requires `email_verified`, and then issues an opaque application session cookie (Secure, HttpOnly, SameSite) with a fixed 7-day server expiry and a hashed session ID in D1.

One reviewed allowlist definition provisions Worker eligibility; an address outside it is denied. The first sign-in binds the Google subject to the account, and a different subject for the same address is denied. Exact-address canonicalization is consistent between provisioning, sign-in and backup ownership; no alias merging or plus-address stripping.

#### Client access states

(one per account on the device)

| State | Allowed | Transitions |
| --- | --- | --- |
| No local access | Sign-in only | Successful online sign-in → Local access granted |
| Local access granted, session valid | Local history; reminder API operations | Session expiry → Local access, session expired; sign-out, or a completed sign-in as another account → Signed out; revocation learned → Revoked |
| Local access granted, session expired | Local history offline; remote operations wait | New sign-in as the same account → session valid; sign-out, or a completed sign-in as another account → Signed out |
| Signed out (fenced) | No health display, reads or writes for that account | New explicit online sign-in by the same email → granted |
| Revoked | No access; local data retained until Delete or same-account reapproval | Reapproval and sign-in → granted |

#### Sign-out sequence

Set the durable fence and broadcast to all tabs; fail in-flight commands with `fenced`; clear projections, drafts and undo; queue server pause and session revocation (with cleanup capability if the session has expired). The app sends what it queued at once, and it stays pending until the server acknowledges it. Sign-out ends only the Bloom session; the user stays signed in to Google, and the next sign-in asks which Google account to use. A cookie, cached response or late `/session` result cannot lift the fence; only completion of a new explicit sign-in can. On reconnect, pending sign-out/cleanup drains before any resume or registration.

#### Completing a sign-in

Starting one first drains any pending sign-out, so the old session is dead, then records a one-use sign-in attempt in the control database. A signed-in session status grants access only by using up the current attempt. Sign-out cancels the attempt, and a newer attempt replaces it. Completing a missing, replaced, used or cancelled attempt changes nothing.

#### Session refresh

On app start, after local history opens, and on each reconnect, the app sends any pending sign-out first and removes it only when the server acknowledges it. It asks for the session status only after that. The attempt a `signed-in` answer may use, and the account a `revoked` answer ends, are the ones current when the status was requested. A late `revoked` answer leaves an account opened since then on screen. When the device cannot save a sign-out or a revocation, the app closes the history and asks to reload. The session is valid when it belongs to the open account, expired when the server answers otherwise, and unknown when the server gives no usable answer or a pending sign-out is not acknowledged. Neither expired nor unknown closes local history. Starting a sign-in stays in the app when the browser reports no connection or the pending sign-out cannot be sent.

#### Account switch

A different approved email signing in gets its own database and never sees another account's projections. It signs the first account out on that device in every tab, as if that user had tapped Sign out **(product-owner decision, #32, 2026-12-24)**. The fence is set before the second account opens. The device queues no session revocation for the first account, because the Worker revokes the session it replaces when the second signs in. The first account's server reminder pause is still required and is part of the reminder work (#52).

In Settings, Sign out is one tap. When the browser reports no connection it first asks for confirmation, because signing in again needs internet. While the session is expired, Settings offers Sign in again and nothing interrupts tracking **(product-owner decisions, #32, 2026-12-24)**.

#### Access copy

**(product-owner decision, #253, 2026-12-24)** On the full screens the message is the headline, and every one offers "Continue with Google":

| State | Copy |
| --- | --- |
| Sign in | "Welcome to Bloom", "Sign in to use Bloom on this device." |
| Sign in, refused | "This Google account can't use Bloom", with nothing about which accounts can |
| Sign in, failed | "Sign-in didn't finish", "Try again." |
| Sign in, no connection | "You need internet to sign in" |
| Access removed | "Your access has ended", "Your history is still on this device." |
| Settings, session expired | Sign in again, "Session ended. Tracking still works." |
| Sign in again, no connection | An alert over Settings: "You need internet to sign in" |
| Sign in again, refused | An alert over the open history: "This Google account can't use Bloom", "Your history is still here." |
| Sign in again, failed | An alert over the open history: "Sign-in didn't finish", "Your history is still here.", Try again |
| Sign out, no connection | "Sign out?", "Your history stays on this device. You need internet to sign in again.", Sign out, Cancel |

#### Offline revocation limits

Remote revocation of a fully offline copy is not promised. No local at-rest encryption is claimed as an access barrier.

### Deletion contract

Delete tracking data: confirmation dialog stating what is erased (local history, settings, reminder records), what is kept (approved access, external backup files), and, if offline or not yet acknowledged, that already scheduled reminders may arrive until server deletion completes. **(approved spec choice)** The dialog offers an optional backup export first. One transaction clears health stores, settings, forecast snapshot, undo and reminder intent, advances dataset generation, and records minimal pending remote cleanup (action, device epoch, scoped cleanup capability, expiry) in the control database. UI memory and other tabs' subscriptions are cleared. Local deletion and remote deletion are shown as separate states; remote is "pending" until the server acknowledges. Forensic erasure is not promised.
