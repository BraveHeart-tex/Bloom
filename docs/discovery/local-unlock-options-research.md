# Optional local unlock methods: capability research

MVP status update, 2026-12-20: the user subsequently excluded a separate app privacy lock from the MVP. This research is retained for future reference; its prior context and candidate methods do not establish active MVP requirements. See the reassessment after Q47 in [the discovery record](period-tracker.md).

Research date: 2026-12-20. Confirmed scope: privacy lock is **off by default** and requires explicit opt-in. The PWA must support offline viewing/logging after setup. Full health history stays local; only encrypted, password-protected manual backups are approved. No automatic backup/sync. Email allowlisting controls online access. This note compares capabilities; it does not choose a security architecture or cryptographic protocol.

## Main finding

**Recommendation:** discuss an app passphrase and device authentication as distinct unlock experiences. Treat a short app PIN as a separate convenience option whose promised protection needs deliberate definition. A screen that hides content and encryption of persisted content are different capabilities; selecting an unlock method does not automatically provide both.

OWASP warns against assuming browser-stored sensitive information is protected simply because the application requires authentication. Web Crypto provides encryption/key-management primitives, while WebAuthn primarily provides public-key authentication. Those APIs do different jobs. [OWASP: browser storage](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html), [MDN: Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API), [MDN: WebAuthn](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API)

## Capability matrix

The protection column describes possibilities, not promised implementation.

| Option | User experience | Persisted-content protection | Offline implication |
| --- | --- | --- | --- |
| App password/passphrase | Enter an app-specific secret. | Can participate in password-derived encryption through established Web Crypto capabilities; checking a password and revealing plaintext is only a UI gate. [MDN: deriveKey](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey) | Local cryptographic operations can be part of an offline design; cached application availability and recovery still need validation. |
| Short local app PIN | Quick numeric entry inside the PWA. | A PIN screen alone is a UI gate. Do not claim it inherits the OS authenticator's protection. **Recommendation:** do not promise it as equivalent to passphrase-protected persisted content without a separately reviewed design. [OWASP: storage](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html), [W3C: authenticator user verification](https://www.w3.org/TR/webauthn-3/#user-verification) | An app-local check can operate offline; this does not establish encryption or recovery. |
| Device authentication/passkey | Browser/OS-mediated verification using available methods. | Ordinary WebAuthn produces authentication assertions. PRF is an additional capability that can support encryption-related key material. [MDN: WebAuthn](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API), [MDN: PRF extension](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API/WebAuthn_extensions#prf) | Local authenticator/PRF use may support offline unlocking, but exact installed-PWA, authenticator, and credential-provider combinations require validation. |
| Email access identity | Sign in through the approved online access flow. | Authorizes hosted-service access; it does not itself decrypt a local health database. Authentication and authorization remain distinct. [OWASP: authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) | Fresh email verification requires its online flow. **Recommendation:** do not require it for each offline local unlock. |

## What “device authentication” can honestly mean

WebAuthn **user verification** locally authorizes use of an authenticator; the standard permits biometrics, PINs, or passwords. User presence alone is a different check. A request can require verification, but should not be marketed as Face ID only: the selected platform/authenticator controls the available verification experience. People sharing an authenticator or its PIN may satisfy the same verification. [W3C: user verification and requirements](https://www.w3.org/TR/webauthn-3/#user-verification)

Ordinary WebAuthn authentication signs a challenge with a credential; it does not hand the website an arbitrary encryption key or native Keychain access. PRF is a separately specified extension whose outputs can support symmetric encryption. Therefore a successful passkey prompt is not, by itself, evidence that persisted content is encrypted. [MDN: authentication flow](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API), [MDN: extensions](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API/WebAuthn_extensions#prf)

WebKit announced PRF support in Safari 18.0 in September 2024. That is useful platform evidence, not proof that every credential provider, authenticator, and installed-PWA state supports the required behavior. **Validation gate:** confirm actual PRF results, required user verification, offline re-entry after a cold launch, and cancellation behavior on the intended devices before offering device authentication as an encryption unlock. No bespoke protocol is proposed. [WebKit: Safari 18.0](https://webkit.org/blog/15865/webkit-features-in-safari-18-0/)

A PWA should claim only the browser APIs it uses, rather than native Secure Enclave or general Keychain capabilities. Apple may synchronize passkeys through iCloud Keychain according to device settings. That credential synchronization is distinct from this app's prohibited automatic health-data synchronization, but matters when describing “single device.” [MDN: WebAuthn interfaces](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API), [Apple: iCloud Keychain](https://support.apple.com/en-us/109016)

## Recovery and lock changes

**Product implications:** if encrypted local history depends on a lost passphrase or unavailable credential, email access alone cannot reconstruct the missing decryption capability. Approved manual backup restoration must work through its own backup password and documented restore flow. A recovered passkey does not restore health records deleted from browser storage; a backup cannot restore entries created after that backup. Browser persistence is also not a backup and users can clear stored data. [MDN: storage durability](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)

**Recommendation:** require the current local unlock method again before changing/disabling it or replacing its recovery settings. OWASP recommends reauthentication for sensitive credential changes. Explain what disabling changes: removing a prompt and changing persisted-data protection are separate actions. Do not silently erase history or promise email-based decryption recovery. [OWASP: sensitive features](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#require-re-authentication-for-sensitive-features)

Keep the opt-in decision separate from implementation details. Established APIs still require an independently reviewed storage/key-management design; MDN explicitly cautions that Web Crypto primitives are low-level and do not make overall security automatic. [MDN: Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)

## Next discovery question

When enabling privacy lock, should users choose an app passphrase, device authentication where supported, or both, and is a short app PIN needed as a separately described convenience option?
