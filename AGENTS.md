## Agent skills

### Workflow

Run issue work through the repo skills in `.agents/skills/` (`/triage-issue`, `/plan-issue-run`, `/implement-issue`, `/design-ticket`, and `/pr-review` to review a PR past CI) and the `pnpm` recipes the README lists. Selecting and closing tickets is in `docs/agents/tickets.md`; validation order and the PR handoff are in `docs/agents/verification.md`.

### Issue tracker

Issues and specs live in GitHub Issues for `BraveHeart-tex/Bloom`. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: root `GLOSSARY.md` and `docs/adr/`. See `docs/agents/domain.md`.

### Boundaries

Before adding code at a boundary (validation, storage, network, clock, randomness, diagnostics, Worker requests), read `docs/adr/0011-one-way-at-each-boundary.md`.

### Commits

Commit messages follow `type(#n): subject` with no trailers or attribution lines; CI checks every PR title and commit, and each merge to `main`. See `docs/agents/commits.md`.

### Design

A look that needs the product owner's approval gets a `Design:` ticket, run with `/design-ticket` on a claude.ai Design canvas; build tickets cite approved frames by ID, such as `15·A-Today-3-window`. See `docs/agents/design.md`.

### Evidence

Post evidence as a comment on the GitHub issue whose work produced it, and link it from the gate record issue when it counts toward a gate. Never write evidence to files in the repository. Format, gate status and the content rule are in `docs/agents/evidence.md`.

### Dependencies

Adding or changing a dependency records its purpose in `docs/dependencies.md`, reviews its install scripts through `allowBuilds`, and scopes any audit exception to one justified advisory. See `docs/agents/dependencies.md`.

## Testing

### Cheapest proof

Prove each behavior with the cheapest proof: the fastest public seam that can observe it and goes red on its regression. Seams in cost order: domain function, local command/query, backup file, component test, Worker boundary, Playwright journey, real device. Move to a costlier seam only for what a cheaper one cannot observe, such as browser storage semantics, layout, painted rendering or installed-iPhone behavior. The seam rules and test quality bar are in `docs/spec/testing.md` under Testing Decisions.

Keep every test tight: inject time and randomness instead of waiting, await the observable event instead of sleeping or polling, and share expensive setup such as a started Worker across a file. When a test needs real time, a browser or a device, its name or setup makes that cost visible.

### Tiers and budgets

Before adding or changing a test, read `docs/agents/testing.md`: it says which tier the test belongs in, what is banned there (real waits, network, retries, processes outside `scripts/`) and its time budget. `pnpm lint` and `pnpm test` fail on a breach. A PR that adds tests reports each file's tier and local runtime.
