# On-device password-encrypted portable backups

Status: recommended, 2026-12-20; format review and real-device recovery validation required before use.

## Requirement

Complete history, including hidden encounters, must be recoverable on a replacement device through a manually saved password-encrypted file. Restore requires the creator's approved email and backup password, previews replacement, offers export first, never merges, and preserves current history on failure. No secret or plaintext processing occurs on the server.

## Decision

Use established browser Web Crypto implementations: PBKDF2-HMAC-SHA-256 derives an AES-256-GCM key from a separate user password. Start with at least 600,000 iterations; benchmark on supported iPhones without silently lowering the baseline. A versioned bounded envelope authenticates its exact header bytes and encrypts owner, timestamp, schema, summary and all records together. Use a random salt of at least 16 bytes, fresh 12-byte IV and 128-bit tag. No homegrown cipher/KDF, remote processing, saved keys/passwords or plaintext temporary export.

Validate envelope limits before expensive processing, authenticate/decrypt locally, compare original email against fresh online approved identity, validate/migrate the entire data model, then preview and explicitly confirm a single atomic replacement transaction. Do not import sessions, server revisions, destination registrations or cleanup credentials. Regenerate derived/reminder state.

## Evidence and alternatives

[Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey) provides native derivation/encryption; [AES-GCM parameters](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams) include authenticated additional data. [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) prefers memory-hard password storage and also documents a PBKDF2-HMAC-SHA-256 work-factor baseline. That advice is not certification of a file format.

Argon2id through an established maintained implementation is a stronger memory-hard alternative but adds browser/WASM delivery and support work. Reconsider if security review or device profiling invalidates the native choice. Plain JSON/unencrypted ZIP violates scope; automatic cloud recovery changes the product. No bespoke cryptographic algorithm is warranted.

## Risks and validation

A weak/forgotten password and externally copied/deleted files remain the user's responsibility. Email matching is an app authorization check: the password can decrypt a copied file outside the app. This is not cryptographic binding to email-account possession or protection from malicious app code.

Gate B1 requires format review, standard known-answer/interoperability checks, corruption/wrong-password/owner/version failures, bounded resource use, all-field calendar-date round trips, interruption/quota preservation, and real iPhone Files export/restore with no plaintext/key/password egress. JavaScript cannot promise secure memory erasure. Exact framing, password encoding, resource caps and compatibility fixtures must be fixed before the first released format. See the [architecture review](../architecture/README.md).
