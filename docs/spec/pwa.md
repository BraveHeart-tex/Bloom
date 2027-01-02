# PWA and supported platform

### PWA lifecycle and deployment

- One HTTPS production origin, stable manifest identity/scope/start URL, standalone display, one root custom worker (injectManifest).
- Precache the complete static shell, routes/chunks, icons, local fonts. Navigation fallback for app routes only; never `/api`, auth callbacks or provider requests. API/auth/push/backup traffic is network-only and never cached. Offline readiness is reported only when the worker controls the page and required assets are present.
- When preparation fails or a required asset is missing, **Try again** in Settings restarts preparation in place, without reloading the page, and the state returns to being prepared. It also restores files missing from a worker that is already installed **(product-owner decision, #520, 2026-12-31)**. Each worker installs, checks and restores only its own version: its precache list holds the SHA-256 of every file, and a downloaded file that does not match is refused, at install and on **Try again**.
- Update: no prompt; when the user returns to the app, activate the waiting worker and reload once, never during an uncommitted edit or while another window is open, unless those windows are quiesced first; offer backup before a storage upgrade. No unconditional `skipWaiting` or auto-reload; keep old assets for supported clients; content-hashed immutable assets; HTML/worker/version revalidate. Backend contracts deploy before clients that need them. Never roll old code onto newer data.
- Foreground start/resume checks updates and reconciles pending work when authorized; no reliance on background sync, timers or worker memory.
- Separate development and production environments, D1 databases, Access policies and Firebase projects; remote development doubles as staging and never gets real health fixtures or production destinations ([ADR 0009](../adr/0009-two-remote-environments.md)). Deploy the checked immutable artifact from the verified commit; pinned tooling/actions; protected credentials and environments; no direct dashboard edits; audited production changes; rehearsed rollback.

### Supported platform

Installed iPhone Home Screen PWA. The supported matrix (current iOS plus a declared minimum, specific device models including the slowest supported) is declared from tested evidence during W1/N1, not guessed. Android is not a target. The primary visual viewport (Presentation contracts) constrains visual design verification only; it does not narrow this matrix or W1's offline durability, storage, update and performance validation across it.
