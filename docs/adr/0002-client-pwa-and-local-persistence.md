# Client-rendered PWA and transactional local persistence

Status: recommended, 2026-12-20; storage and update behavior require validation. Extends [ADR 0001](0001-local-health-history-and-minimal-reminder-data.md).

## Requirement

The installed iPhone app must support viewing, logging and correcting history offline, retain unknown versus explicit values, isolate approved accounts in application behavior, and recover through manual encrypted backups. Operational simplicity and production-quality integrity matter more than server rendering.

## Decision

Use React/TypeScript/Vite with declarative React Router. IndexedDB through Dexie is the durable health source; reactive read projections use dexie-react-hooks. Keep transient drafts in React. Use account-specific databases with ownership checks, transaction-scoped commands, revision checks, immutable schema upgrades and atomic replacement restore. No duplicate global state store, cloud synchronization or generic repository framework.

Use one custom PWA worker, built with vite-plugin-pwa injectManifest and Workbox precaching. Cache static assets only. Prompt for coordinated updates after committed edits; do not force activation/reload over active work. Health records never enter HTTP caches.

## Evidence and alternatives

[Dexie](https://dexie.org/docs/Tutorial/Design) supports transactional operations and versioned upgrades. [Reactive queries](https://dexie.org/docs/dexie-react-hooks/useLiveQuery()) avoid a second durable state representation. SQLite/WASM adds a database runtime and file lifecycle without a demonstrated requirement. localStorage is unsuitable for atomic multi-record operations. Server rendering adds deployment/execution complexity without an approved SEO or initial-content need.

[Custom worker support](https://vite-pwa-org.netlify.app/guide/inject-manifest) permits explicit update and push handling. A generated worker is simpler but less controllable. Native applications improve platform integration but change the approved distribution scope.

## Risks and validation

Browser storage is not backup: [WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/) documents quota and eviction behavior. Account databases do not cryptographically isolate same-origin code. Test real iPhone storage availability, offline relaunch, quota errors, upgrades/old tabs, revisions, interruption and restore before release. The accepted code/release trust model and its residual risks are recorded in [ADR 0004](0004-access-and-browser-trust.md); security controls still require implementation evidence. Execution detail and acceptance gates L1/W1 are canonical in the [architecture review](../architecture/README.md).
