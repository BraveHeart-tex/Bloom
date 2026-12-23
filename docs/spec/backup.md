# Backup

### Backup contract

Mechanism per [ADR 0005](../adr/0005-portable-encrypted-backups.md) and the [proposed v1 envelope](../architecture/README.md#portable-encrypted-backups): Web Crypto PBKDF2-HMAC-SHA-256 (≥ 600,000 iterations, not silently lowered) deriving a non-extractable AES-256-GCM key; ≥ 16-byte random salt; fresh 12-byte IV; 128-bit tag; exact serialized header authenticated as additional data; owner email, export instant, schema version, summary and all records encrypted together. No plaintext email, dates or counts in the header or suggested file name. Password is never trimmed or transformed, never stored.

Fixed before the first released format (B1 obligations): exact framing, password encoding, KDF and file-size resource caps (after device profiling), compatibility fixtures.

Export: includes all stores' health records, hidden encounters and settings needed to reproduce the dataset; excludes sessions, offline-access state, device registrations, cleanup secrets, server revisions, forecast snapshots and reminder intent. The UI states that hidden sexual entries are included and that a forgotten password is unrecoverable. Export runs entirely on-device and saves via the platform share/download path.

Restore sequence:
1. Require fresh online sign-in for the active account.
2. Check envelope magic/version and resource bounds before key derivation.
3. Derive key, authenticate and decrypt locally. Wrong password or tamper → `decrypt-failed` without distinguishing which.
4. Compare canonical encrypted owner email with the authenticated identity → `owner-mismatch`.
5. Validate the whole data model with boundary schemas and invariants (dates, exclusivity, overlaps, gap anchors, duplicates); migrate old schemas in memory → `invalid-backup` or `unsupported-version`.
6. Preview: backup export date and summary counts; warn when local data revision is newer than the backup; offer export of current history first.
7. Explicit confirmation; freeze local commands; recheck data revision (changed → return to preview).
8. One transaction replaces all health stores and settings, advances dataset generation, removes forecast snapshot and reminder intent, marks reminders pending. Failure (`storage-failed`, interruption) leaves the previous dataset unchanged.
9. Recompute forecasts; reconcile reminders when online; show stale remote schedule state until then.

No merge. No server involvement in any backup byte or secret.
