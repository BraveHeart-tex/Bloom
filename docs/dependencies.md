# Dependencies

Every direct dependency, its workspace and its purpose. Versions are pinned exactly in the `catalog` of [pnpm-workspace.yaml](../pnpm-workspace.yaml). A new dependency needs a row here and review in the change that adds it; the policy is in [dependencies](agents/dependencies.md). A direct dependency without a row, or a row naming no current dependency, fails `pnpm test` (`scripts/dependency-policy.test.ts`).

## Toolchain

| Tool    | Version | Pinned in                                                       | Enforcement                                                                                                                                         |
| ------- | ------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js | 26.15.1 | `.node-version`, `engines.node`                                 | `engineStrict` fails `pnpm install`, the first `pnpm verify` step, on any other version                                                             |
| pnpm    | 12.30.1 | `packageManager`, `engines.pnpm`, `PNPM_SHA256` in `verify.yml` | `pmOnFail: error` fails any other pnpm before it runs; `engineStrict` backs it up; `verify.yml` fails when the downloaded tarball's SHA-256 differs |
| Actions | SHA     | [.github/workflows/](../.github/workflows/)                     | Each action is pinned to a full commit SHA with its release tag noted                                                                               |
| zizmor  | 1.33.1  | `ZIZMOR_*` in `verify.yml`                                      | The job that lints workflows fails when the downloaded binary's SHA-256 differs                                                                     |
| jq      | 1.8.2   | `JQ_*` in `verify.yml`                                          | The jobs that run the `tooling` tests fail when the downloaded binary's SHA-256 differs                                                             |

## Packages

| Package                            | Workspace                          | Purpose                                                                                                     |
| ---------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `motion`                           | `@bloom/web`                       | Springs for screens, tabs and the calendar, with the shared values of `src/motion/` (#397)                  |
| `react`, `react-dom`               | `@bloom/web`                       | UI runtime (architecture stack: React)                                                                      |
| `react-router`                     | `@bloom/web`                       | Declarative client routing for the app shell (architecture stack: React Router)                             |
| `@base-ui/react`                   | `@bloom/web`                       | Accessible behavior under the owned primitives in `apps/web/src/ui/` (architecture stack: Base UI)          |
| `@fontsource-variable/nunito`      | `@bloom/web`                       | Nunito, the approved typeface (#85), served from the app's own origin                                       |
| `cn`                               | `@bloom/web`                       | Class merging in the owned primitives; the package shadcn's source imports                                  |
| `class-variance-authority`         | `@bloom/web`                       | Typed variant and size classes of the owned Button, as in shadcn's source                                   |
| `tailwindcss`, `@tailwindcss/vite` | `@bloom/web`                       | Utility classes compiled at build time by a Vite plugin (architecture stack: Tailwind)                      |
| `vite`                             | `@bloom/web`                       | Web build and dev server (architecture stack: Vite)                                                         |
| `vite-plugin-pwa`                  | `@bloom/web`                       | Builds the service worker and lists the files it precaches (ADR 0002)                                       |
| `workbox-precaching`               | `@bloom/web`                       | Precache of the static shell in the service worker (ADR 0002)                                               |
| `workbox-routing`                  | `@bloom/web`                       | App-route navigation fallback in the service worker (ADR 0002)                                              |
| `@vitejs/plugin-react`             | `@bloom/web`                       | JSX transform for Vite                                                                                      |
| `@types/react`, `@types/react-dom` | `@bloom/web`                       | React type definitions                                                                                      |
| `@types/node`                      | root, `@bloom/web`, `@bloom/tests` | Node type definitions for config files and tests                                                            |
| `wrangler`                         | `@bloom/api`, `@bloom/tests`       | Worker build (`deploy --dry-run`), CI deploys and D1 migrations (deployment.md), and a local Worker harness |
| `@cloudflare/workers-types`        | `@bloom/api`                       | Workers runtime type definitions                                                                            |
| `@cloudflare/vitest-plugin`        | `@bloom/api`                       | Worker tests inside the local Workers runtime (Worker boundary seam); reads `wrangler.jsonc` and its assets |
| `typescript`                       | root                               | Strict type check (`tsc --build`); test counts in `pnpm commit:check`                                       |
| `eslint`, `@eslint/js`             | root                               | Lint                                                                                                        |
| `typescript-eslint`                | root                               | Type-aware lint rules                                                                                       |
| `@vitest/eslint-plugin`            | root                               | Lint rules that block skipped, focused, assertion-free and conditional tests (ADR 0011 guardrails)          |
| `eslint-plugin-react-hooks`        | root                               | Rules of Hooks and the React Compiler lint rules on `apps/web` components (`recommended` config)            |
| `eslint-plugin-jsx-a11y`           | root                               | Static accessibility rules on `apps/web` components (`recommended` config)                                  |
| `prettier`                         | root                               | Formatting check                                                                                            |
| `knip`                             | root                               | Unused file, export and dependency check                                                                    |
| `vitest`                           | root, `@bloom/api`, `@bloom/tests` | Test runner                                                                                                 |
| `jose`                             | `@bloom/api`                       | Verifies Google ID tokens against Google's published keys (ADR 0004); Web Crypto only, no dependencies      |
| `zod`                              | `@bloom/contracts`                 | Request and Google reply schemas at the Worker boundary (ADR 0011); no dependencies                         |
| `temporal-polyfill`                | `@bloom/domain`                    | `Temporal.PlainDate` arithmetic for `CalendarDate` (ADR 0003); delegates to native `Temporal` when present  |
| `fast-check`                       | `@bloom/domain`, `@bloom/web`      | Property-based domain and local command tests                                                               |
| `@commitlint/cli`                  | root                               | Commit message check for the commit hook and `pnpm commit:check` ([commits](agents/commits.md))             |
| `@commitlint/config-conventional`  | root                               | Conventional commit rules that `commitlint.config.ts` extends                                               |
| `@commitlint/lint`                 | root                               | Checks messages in process in `scripts/commitlint.test.ts`, without a CLI start per case                    |
| `@commitlint/load`                 | root                               | Loads `commitlint.config.ts` for `@commitlint/lint` in the same test                                        |
| `husky`                            | root                               | Installs the `commit-msg` hook on `pnpm install`; a convenience, CI enforces                                |
| `dexie`                            | `@bloom/web`                       | IndexedDB wrapper: account and control databases, transactions and live projections (ADR 0002)              |
| `fake-indexeddb`                   | `@bloom/web`                       | In-memory IndexedDB for local command tests in Vitest (local command/query seam), a fresh factory per test  |
| `jsdom`                            | root                               | DOM for component tests in the Vitest `app` project; root, because Vitest loads it as its peer              |
| `@testing-library/react`           | `@bloom/web`                       | Renders components and queries them by role and name in component tests                                     |
| `@testing-library/dom`             | `@bloom/web`                       | Required peer of `@testing-library/react` and `@testing-library/user-event`                                 |
| `@testing-library/user-event`      | `@bloom/web`                       | Keyboard and pointer input in component tests                                                               |
| `axe-core`                         | `@bloom/web`                       | Accessibility check in component tests, journeys, `pnpm {design,lab}:check`                                 |
| `@playwright/test`                 | `@bloom/web`                       | WebKit for journeys, `pnpm {design,lab}:check`, `frames:*` and what fake IndexedDB cannot show              |

## Audit exceptions

An advisory `pnpm audit` reports and that is reviewed as not applicable, or accepted until a fix ships, goes in `audit.ignore` of [pnpm-workspace.yaml](../pnpm-workspace.yaml) by its GHSA ID, with a row here. A listed advisory without a row, or a row without a listed advisory, fails `pnpm test`.

| Advisory | Package | Justification |
| -------- | ------- | ------------- |

None are listed.

## Compatibility constraints

- TypeScript is pinned to 6.0.x because `typescript-eslint` 8.76 supports `typescript <6.1.0`.
- `@cloudflare/vitest-plugin`, the supported Worker test environment, supports `vitest ^4.1 || ^5`, so it no longer holds Vitest at 4.1.x. It replaces `@cloudflare/vitest-pool-workers`, which Cloudflare renamed to it and no longer updates.
- `@cloudflare/vitest-plugin` is pinned to 1.13.0 because its `miniflare` dependency, 5.20261216.0, is the one `wrangler` 4.176.0 uses, so the Worker tests and the build run one local runtime. Upgrade the two together. Its Worker project reads the assets directory `apps/web/dist`, so it runs after `pnpm build`, as `pnpm verify` orders it.
- The domain imports `Temporal` from `temporal-polyfill`, the side-effect-free entry that uses native `Temporal` when the engine has it and the pinned implementation otherwise. The supported iPhone matrix is not declared yet, so it ships until #59 records native `Temporal` (row 8) on every supported device; revisit then. The domain tests check native results against `temporal-polyfill/implementation`; a disagreement on a supported engine is escalated, not patched.
- fast-check 5 `fc.assert` returns a promise: tests `await` it, or a failing property surfaces only as an unhandled rejection outside its test.
- `strictDepBuilds: true` fails `pnpm install` on any dependency whose install or build script is not decided in `allowBuilds`; pnpm 12 defaults to it, and the setting keeps the rule from resting on a default.
- `esbuild` and `workerd` install scripts are denied in `allowBuilds`; both ship their platform binaries as optional dependencies, so the scripts are not needed.
- `@playwright/test` brings `playwright` and `playwright-core` and no install script, so `allowBuilds` is unchanged. It is a test-only dependency that starts processes and downloads the WebKit build its version pins from Playwright's CDN; `pnpm test:browser` runs `playwright install webkit`, which downloads nothing once that build is present. CI runs every WebKit job in `mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199` as runner user 1001 with Bash. The image contains WebKit and its Ubuntu packages; no CI job installs system packages. Workflow tests require the image tag to match the workspace's Playwright pin, so a version update must also select and review the matching image digest. Playwright WebKit is not proof of installed iPhone behavior.
- `eslint-plugin-jsx-a11y` 6.10.2 declares ESLint 9 as its highest peer while this repository runs ESLint 10, so `pnpm install` warns about the peer. Its rules report violations correctly on 10.17.0; the seeded violations in `scripts/eslint-boundaries.test.ts` prove it on every run. It ships no types, and `@types/eslint-plugin-jsx-a11y` installs a second, deprecated ESLint 9, so `scripts/eslint/jsx-a11y.ts` types the one config used. If a later ESLint breaks it, escalate rather than patch or fork.
- `react-router` 8.5.5 (with `cookie-es` and `@remix-run/route-pattern`) and `@base-ui/react` 1.10.0 (with `@base-ui/utils`, `@floating-ui/*`, `reselect` and `use-sync-external-store`) have no install script. Only the declarative router and the Base UI `Button` are imported. The router's data and framework modes, which hold its `fetch`, `sessionStorage` and inline-script code, stay unused, so the enforced CSP does not change.
- `motion` 15.1.0 (with `framer-motion`, `motion-dom` and `motion-utils`) has no install script, network call, storage use or `eval`. Its `motion` component fetches its layout and drag code as chunks of Bloom's own build, which the service worker precaches. It sets styles through the DOM API, so `style-src 'self'` does not change, except that `AnimatePresence` with `mode="popLayout"` and `AnimateView` add a `<style>` element, which the enforced CSP refuses: use neither. `apps/web/browser-tests/motion.spec.ts` proves that a part moves under the served policy. Without an `onUpdate` prop a part runs `opacity` and `transform` on the browser's animation clock with a start time from `performance.now()`. In WebKit that clock can run behind (282 ms in a journey), so the part waits before it moves; `inStep` in `src/motion/in-place.tsx` keeps it on the library's clock.
- `tailwindcss` and `@tailwindcss/vite` 4.3.5 (with `@tailwindcss/node`, `@tailwindcss/oxide`, `enhanced-resolve`, `jiti` and `magic-string`) run at build time only and have no install script; `oxide` ships its native scanner as optional platform packages. They read the source tree and emit one stylesheet file, so `style-src 'self'` does not change.
- `@fontsource-variable/nunito` 5.3.1 has no dependency, script or runtime code: it holds font and CSS files under the OFL-1.1. `app.css` declares its own `@font-face` for the upright Latin file only, because the package's stylesheets declare every script. The file is over Vite's 4 KB inline limit, so the build emits it as a hashed asset and `font-src 'self'` does not change.
- `cn` 0.5.2 has no dependency or install script. Only its root entry is imported, which is pure string handling; its `build`, `vite` and `next` entries read and write files and stay unused. `class-variance-authority` 0.7.1 (with `clsx`) is also pure and has no install script.
- The `shadcn` CLI is not a dependency: it runs through `pnpm dlx` at the version [adding a shadcn component](agents/dependencies.md#adding-a-shadcn-component) names. It fetches source from `ui.shadcn.com`, which is reviewed as application code.
- `jsdom`, `axe-core` and the Testing Library packages are test-only: none has an install script, and none reaches the web build. `jsdom` can run page scripts and fetch subresources; Vitest's environment leaves subresource loading off, and `bloom/bounded-tests` bans network calls in the tests.
- `overrides` in `pnpm-workspace.yaml` moves two transitive packages, both outside the production dependencies, past advisories their parents still pin them to. Neither replacement has an install script.
  - `miniflare>ws` is 8.23.4 because every `miniflare` release up to 5.20261217.1 pins `ws` to exactly 8.23.1. Remove it when the `miniflare` that `wrangler` and `@cloudflare/vitest-plugin` use depends on `ws` 8.23.4 or later.
  - `workbox-build>glob` is 15.0.20, which brings `minimatch` 11.0.31, because `workbox-build` 7.4.1, the latest release, accepts only `glob ^11.0.1`. Its one use is a `globSync` call that lists the files to precache. Compare the precache list in `apps/web/dist/service-worker.js` when this version changes. Remove it when `workbox-build` accepts `glob` 15.0.14 or later, with `minimatch` 11.0.8 or later.
- pnpm's default minimum release age applies with `minimumReleaseAgeStrict: true`, so pnpm cannot silently add release-age exclusions; none are configured.
- `verifyDepsBeforeRun: false` stops pnpm 12 from re-resolving and rewriting the lockfile before `pnpm verify` starts; the frozen install inside `pnpm verify` is the lockfile check.

## Verification scope

- Knip runs twice. `knip --include-entry-exports` fails on any file, export, dependency or catalog entry nothing uses, tests included. `knip --production` fails on internal exports and files kept alive only by tests; `scripts/test-support/` and `packages/*/src/test-support/` are test-only by design and excluded from it. A package's entry exports may be covered by tests before their first consumer lands. The same holds for the local store root `apps/web/src/local/index.ts`, a production entry until the first feature view imports it; `apps/web/src/**/test-support/` is test-only. `treatConfigHintsAsErrors` fails on stale Knip configuration.
- Prettier skips the pre-existing approved documents under `docs/adr/`, `docs/agents/`, `docs/architecture/`, `docs/discovery/` and `docs/spec/` so this change does not rewrite normative text. Formatting them is a separate, reviewed change. Every other file is checked.
- Vulnerability scanning is the `audit` workflow ([audit.yml](../.github/workflows/audit.yml)), not a `pnpm verify` step, so verify stays deterministic and makes no advisory-database call. It runs `pnpm audit` with no severity floor on every push to `main`, daily and on demand, and proves on each run that the same command fails on a committed lockfile pinning a known-vulnerable version (`scripts/fixtures/audit-vulnerable/`).
- Workflow linting is zizmor in [verify.yml](../.github/workflows/verify.yml), in the `Full verify (non-browser)` job on a pull request and the `Full verify` job on `main`, as steps rather than a job or a `pnpm verify` step, so `scripts/merge-check.ts` needs no job name for it and local verify needs no extra binary. It downloads the pinned release binary from GitHub (outbound.json, CI runtime), runs `zizmor --offline .github/workflows` with the default persona and fails on any finding; a real finding is fixed in the workflow, not suppressed. Each run first proves the same binary fails on a committed workflow with a template injection (`scripts/fixtures/zizmor-template-injection.yml`).
- Import restrictions and comment rules are owned by #16; artifact/privacy assertions by the tickets that introduce the artifacts.
