# Access identity, offline ownership and browser delivery trust

Status: **accepted trust model**, approved by the product owner on 2026-12-20 after the architecture review; sign-in mechanism and session length amended on 2026-12-23. Reviewed bundled dependencies and approved application releases are part of the application's trusted computing base. Browser-enforced isolation of every third-party dependency is not required. Authentication/lifecycle mechanisms remain recommended engineering choices subject to validation, not implemented guarantees.

## Requirement

Email allowlisting controls eligibility. Only the same approved user may reopen retained local history after sign-out. Offline tracking remains available after setup. The operator must have no remote history inspection feature or privileged health-record access path. No separate app lock is in scope. Authentication, application authorization and cryptographic protection remain distinct.

The approval resolves the earlier ambiguity in discovery's script/state and operator-access language as described below. It does not permit health-record uploads, third-party diagnostics, remote recovery or health-data synchronization.

## Decision

Trust reviewed, pinned, self-hosted bundled dependencies and approved releases as application code, including the minimum necessary FCM integration. Their code can execute with the application's origin privileges; module/import conventions are maintainability controls, not browser-enforced isolation. No separate-origin health frame or sandbox per dependency is required.

Use Google sign-in (OpenID Connect, authorization code flow) on the explicit online sign-in path. The Worker runs the flow with PKCE, `state` and a single-use `nonce`, one fixed redirect URI per environment, and only the `openid email` scopes. It verifies the ID token's signature, issuer, audience, expiry and nonce, and requires `email_verified` and an address on the allowlist. The first sign-in binds the Google subject (`sub`) to the account; a later sign-in with the same address and a different subject is refused. Google tokens are used once and never stored or sent to the browser.

Issue a separate opaque, HttpOnly application API session with a fixed 7-day server expiry, authorize each operation and validate current allowlisting. Sessions are rows in D1, so one session can be revoked without ending the others. Static offline assets need no identity-bearing contents. Keep a persistent account-specific offline-access marker until sign-out or learned revocation, independently of online session expiration.

Sign-out first sets a durable local fence across tabs, clears memory and queues server pause/revocation. An existing cookie cannot silently reopen history. A new explicit online same-email sign-in is required. No guarantee of remote revocation while fully offline, physical-device access protection, or local encryption is claimed. A narrowly scoped cleanup capability can complete pending pause/delete after API-session expiry without granting read or create access.

## Mandatory security requirements

- No remotely loaded third-party executable scripts, including CDN scripts, remote imports or remotely loaded third-party executable modules/workers. Self-host reviewed build artifacts and assets; no runtime page-modification or script-injection service.
- No advertising, analytics, session replay or third-party diagnostic SDKs. Minimal first-party operational monitoring remains restricted to the architecture's non-health allowlist; no state capture or automatic exception uploads.
- Minimize direct/transitive dependencies, especially code processing health records, decrypted backups or passwords. Each dependency addition/change needs a documented purpose and review of capabilities, transitive changes and install/build scripts. FCM approval covers messaging/installation only, not other Firebase SDKs.
- Commit/enforce dependency lockfiles, use frozen installs, scan dependencies for vulnerabilities in CI and on a recurring basis, and review manifest/lockfile changes. Unresolved findings need explicit scoped review under the integration policy; scans must not be globally muted. Run no unreviewed install scripts.
- Enforce a restrictive CSP, including same-origin executable code and narrowly approved connections. Explicitly approve outbound destinations and purposes for browser, service worker, backend and CI separately. Browser connect-src alone is not a universal egress barrier; constrain forms, images, frames and other channels too. Workers have no browser CSP: restrict server outbound calls to fixed approved provider endpoints in code and validate traffic. No arbitrary forwarding endpoint.
- Health records, backup passwords, plaintext backups and decryption keys must never be transmitted to the operator, server or third-party services by approved application behavior. Encryption/decryption remains on-device. The existing narrow reminder-metadata allowance does not authorize record upload or diagnostic copies. A user-initiated encrypted manual backup file remains the approved portable recovery mechanism.
- Protect source, CI and deployment from unauthorized changes: a `main` ruleset that requires a pull request and the `Merge check` status check and rejects force pushes and deletion, `pnpm verify` in CI on every pull request and every push to `main` ([ADR 0010](0010-pr-only-integration-through-a-merge-queue.md)), restricted workflow/release configuration changes, least-privilege credentials, MFA for publisher accounts, protected production deployment credentials/environments, pinned build tooling/actions, and deployment of the checked immutable artifact from the verified commit. Untrusted PR jobs receive no production secrets; restrict/disable direct dashboard edits and alternate publishing paths. Audit production changes and rehearse rollback. Routine approved integration is a merge-queue squash merge of a PR whose head commit the maintainer approved with `pnpm pr:approve`; no approving GitHub review is required for routine changes.

## Explicit reconciliation with discovery

The product owner's approval is the authority for these clarifications; the current discovery digest, engineering standards and validation scenarios link to this decision. Earlier interview wording remains historical provenance.

| Existing privacy requirement | Stronger interpretation this PWA cannot guarantee | Approved meaning and retained obligation |
| --- | --- | --- |
| “Third-party scripts must not have access to sensitive application state” | Every bundled third-party dependency is technically denied local-state access | Reviewed bundled code is trusted application code. Remote third-party executable scripts and the prohibited SDK categories are forbidden. Minimize/review dependency capabilities; no claim of per-dependency browser isolation. |
| “The operator must not have a mechanism to remotely inspect users' health history” | Even a malicious publisher cannot modify a future release to read/exfiltrate data | Approved releases contain no admin/support endpoint, remote command, diagnostic upload or privileged account that retrieves health history. Release publication is a trusted capability, protected and audited, not cryptographically prevented from changing the app. |
| Health history and backup secrets stay on-device | Local-first storage makes exfiltration impossible under arbitrary same-origin code | Approved code must never upload records/passwords/plaintext backups/keys; prove data flows and egress tests. Compromise of trusted code can violate this invariant and remains a disclosed risk. |
| Server may hold minimal delivery/scheduling metadata | “Never leave the device” also forbids the separately approved reminder instructions | Preserve ADR 0001's narrow exception for upcoming reminder instructions and separately opted-in detailed text. Timing/content remain sensitive; do not include raw records or unrelated derived health state. Manual encrypted file export remains user-controlled, not cloud health storage. |

Email allowlisting, offline ownership checks, backup-password protection, no diagnostic health data, metadata retention and the accepted unlocked-device limitation remain unchanged. No requirement is silently relaxed into a claim that CSP, scanning or module structure proves isolation.

## Evidence and alternatives

[Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) avoids operating email authentication, and its `sub` is a stable identifier where an email address is not. Every approved user has a Google account. Signing out of Bloom ends only the Bloom session; the user stays signed in to Google.

This replaces the original choice, Cloudflare Access email OTP with a 24-hour session (product owner, 2026-12-23). An [iOS Simulator spike](https://github.com/BraveHeart-tex/Bloom/issues/21#issuecomment-8006904906) showed Access returning to the installed app, but every sign-in needed an emailed code, and Access logout left the user on Cloudflare's page. The costs accepted in exchange are a client secret, a public callback endpoint and an OAuth flow in the Worker. Firebase Auth adds another SDK in the browser; custom magic links add token and email abuse handling. A signed session cookie without a D1 row was rejected because it cannot be revoked individually.

[Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) supplies an origin isolation unit, not an npm dependency sandbox. [FCM receiving documentation](https://firebase.google.com/docs/cloud-messaging/web/receive-messages) places notification handling in the page/service worker. The chosen reviewed local bundle fits the accepted trust model; CDN SDK loading does not. A separate-origin notification/health-frame arrangement adds storage, installation and offline complexity without an approved isolation requirement. Direct Web Push would change the selected FCM direction and would not isolate other same-origin code.

## Residual risks and validation

- Compromised bundled dependencies could access sensitive local data.
- Compromised or malicious application releases could access or transmit local data, including via otherwise approved destinations.
- Local-first storage does not protect against malicious application code running within the same origin. Separate databases, sign-out fences and import rules do not change that capability.
- CSP and dependency scanning are defense-in-depth measures, not absolute guarantees. They neither prove absence of malicious code nor prevent every exfiltration path.

Google account compromise, XSS, compromised browser/OS and unlocked-device access remain additional risks. Backup encryption protects a saved file, not plaintext while trusted code processes it.

The trust choice is resolved and does not block `/to-spec`. T1 remains an implementation/release evidence gate: dependency and outbound-destination inventories, absence of prohibited scripts/SDKs, enforced CSP, frozen installs/scanning/review, protected build/deployment and synthetic privacy-egress tests. Also validate Google sign-in's return to the installed app, exact identity/owner mapping, old-cookie races, cross-user tabs, offline API expiry and cleanup capabilities. See the [architecture handoff](../architecture/README.md) for the full threat model and release gates. None has been implemented or passed by this documentation approval.
