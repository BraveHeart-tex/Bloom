## Agent skills

Run issue work and PR reviews through the matching skill in `.agents/skills/`. Some are user-invoked and absent from your skill list: when asked for that work in plain words, open the `SKILL.md`. Use the `pnpm` recipes the README lists.

Commit messages and PR titles follow `type(#n): subject`; see `docs/agents/commits.md`.

## Read before you act

A cited doc section includes its subsections. When you need only one of them, also read the text directly
under its parent heading, which holds the rules they share.

- **Add or change a test:** `docs/agents/testing.md`, for the cheapest proof, tiers, bans and time budgets. For a component or browser test, also `docs/agents/testing-ui.md`.
- **Add code at a boundary** (validation, storage, network, clock, randomness, diagnostics, Worker requests): `docs/adr/0011-one-way-at-each-boundary.md`.
- **Name a domain concept or change behavior:** `docs/agents/domain.md`, for `GLOSSARY.md` and the ADRs.
- **Change, show or write about a prediction** (next period, ovulation, fertile window, cycle phase, a
  late period): `docs/agents/predictions.md`. One clear answer, never a range of possible dates.
- **Verify, push or open a PR:** `docs/agents/verification.md`, by section. Finished work that
  changed files goes to a draft PR without asking (Handoff).
- **Handle a failure after a merge:** `docs/agents/after-merge.md`.
- **Select, shape, rescope or close a ticket:** `docs/agents/tickets.md`.
- **Create, edit or label an issue:** `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md`.
- **Record evidence:** `docs/agents/evidence.md`. Evidence is an issue comment with synthetic data only, never a repository file.
- **Change anything in the UI:** `DESIGN.md`, for which token, component and layout to use. Take a component [from `#ui`, shadcn or Base UI](DESIGN.md#where-a-component-comes-from) before you hand-build one.
- **Design or build a look no approved frame covers:** `docs/agents/design.md`. It needs a `Design:` ticket first.
- **Add or change a dependency:** `docs/agents/dependencies.md`.
