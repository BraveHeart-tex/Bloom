# Testing tiers and budgets

Which seam proves a behavior, which tier its test goes in, what it may do there and how long it
may take.

## Cheapest proof

Prove each behavior with the cheapest proof: the fastest public seam that can observe it and goes
red on its regression. Seams in cost order: domain function, local command/query, backup file,
component test, Worker boundary, Playwright journey, real device. Move to a costlier seam only for
what a cheaper one cannot observe, such as browser storage semantics, layout, painted rendering or
installed-iPhone behavior. The seams and the test quality bar are in the
[Testing Decisions](../spec/testing.md#testing-decisions).

## Tiers

| Tier | Files | May use | Run it alone |
| --- | --- | --- | --- |
| unit | `packages/*/src/**/*.test.ts`, `apps/web/src/**/*.test.ts` | pure functions, fake IndexedDB, injected clock and IDs | `pnpm test --project app` |
| component | `apps/web/src/**/*.test.tsx` | jsdom, Testing Library, user-event, the axe check | `pnpm test --project app` |
| tooling | `scripts/**/*.test.ts` | temporary folders, `git`, and one real start of the tool under test | `pnpm test --project tooling` |
| integration | `apps/api/src/**/*.test.ts`, `tests/**/*.test.ts` | one local Worker per file | `pnpm test --project worker`, `pnpm test tests/` |
| browser | `apps/web/browser-tests/*.spec.ts` | Playwright WebKit | `pnpm test:browser` |

Integration tests read `apps/web/dist`, and `scripts/artifact-hash.test.ts` hashes both built
apps, so run `pnpm build` first. `pnpm verify` runs every tier.

## Component tests

A component test proves what a view shows and does: its states, names, keyboard actions and
structural accessibility. The file extension picks the environment: `.test.tsx` runs under jsdom
and `.test.ts` stays in Node, both in the `app` project with its budgets. Render through
`apps/web/src/test-support/render-component.ts`, which unmounts after the test:

```tsx
import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderComponent } from "../test-support/render-component.ts";
import { PauseSwitch } from "./pause-switch.tsx";

test("Space turns the pause on", async () => {
  const { user, expectAccessible } = renderComponent(<PauseSwitch />);
  await user.tab();
  await user.keyboard(" ");
  expect(await screen.findByRole("switch", { checked: true })).toBeDefined();
  await expectAccessible();
});
```

Query by role and name, as a person using assistive technology would. `expectAccessible` runs axe
on the document and names each rule that fails. It skips the rules jsdom cannot judge because it
computes no layout (`color-contrast`, `scrollable-region-focusable`) and `region`, which judges a
whole page rather than one component; prove those in a browser test.

## Rules

Lint (`bloom/bounded-tests`) fails the first four in every tier:

- **No real waits or polling:** no `setTimeout`, `setInterval`, `vi.waitFor`, `expect.poll`,
  `waitForTimeout`, or Testing Library's `waitFor` or `waitForElementToBeRemoved`. Await a
  `findBy` query, inject the clock or a `sleep`, use fake timers, or await the event.
- **No network:** no global `fetch`, sockets or HTTP modules. Fake the transport at the
  outbound edge. A local Worker's own `server.fetch` is fine.
- **No processes outside the tooling tier.**
- **No retries:** a retry hides a race. Fix the race.
- **Start a tool once per behavior only it can show.** Cover the remaining cases in process,
  through an injected `Runner`, `lint` or `generate`, as `scripts/commit-check.test.ts` does.
  Most suite time is process starts, and they slow every test running beside them.
- **Declare the cost:** a test that starts a process ends its name with `(spawns git)` or
  `(runs wrangler twice)`. When a test needs real time, a browser or a device, its name or setup
  makes that cost visible.
- **Share expensive setup** (a Worker, an ESLint instance, a git repository) in `beforeAll`.
  Share only what no test changes, or give each test its own folder or fresh storage.
- **Clean up what you start:** close stores and servers, stop child processes and remove
  temporary folders in `afterAll` or `onTestFinished`, so a failing test cleans up too.
- **Use `test.each`** for cases that differ only in data.
- **Never raise a timeout or budget, or lower `numRuns`, to get a pass.** Make the test cheaper.

An exception is an `eslint-disable-next-line bloom/bounded-tests -- <reason>`.

## Budgets

`scripts/lib/test-budget.ts`, configured in `vitest.config.ts`, fails `pnpm test` when one test
is over its budget. A name that declares its cost gets the larger one. On a local machine whose
load average exceeds its cores, such as one running several agents, it only warns; CI always
fails.

| Project | Test | Test that declares its cost | Whole tier (warns) |
| --- | --- | --- | --- |
| `app` | 3 s | 5 s | 20 s |
| `tooling` | 3 s | 8 s | 60 s |
| `worker` | 3 s | 5 s | 10 s |

The numbers leave room for a busy CI runner and are limits, not targets: alone, a unit test
takes milliseconds and a tooling test under a second. A tier's time is the sum over its files,
not wall time. Timeouts sit above the budgets and only stop hangs: 15 s per `tooling` or
`app` test, 5 s per `worker` test, 15 s per browser test and 2 minutes per browser run.

## Report new tests

A pull request that adds tests lists them in its description, one line per file, with the
[tier](#tiers) and the time from a run of that file alone (`pnpm test <file>`):

```markdown
Added tests:
- `scripts/x.test.ts`: tooling, 3 tests, 0.4 s; spawns git once
```

A file needs an entry when the diff from the merge base adds a `*.test.ts(x)` or `*.spec.ts(x)`
file, renames a non-test file to such a path, or edits or renames a test file so that it declares
more tests, [counted](verification.md#handoff) as for `Removed tests:`. Tests moved in from another
file, or a table split into separate tests, count. Name a renamed file by its new path.

`pnpm commit:check` fails the PR naming each file the list omits, and each entry whose text after
the path has no tier or no time, a number followed by `ms`, `s` or `min`. It does not run or time
the tests or compare the tier with the path, and rows added to a `test.each` table do not raise the
count: review catches those.
