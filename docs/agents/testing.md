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
apps, so run `pnpm build` first. `pnpm verify`, which CI runs, covers every tier. Only the artifact hash test is left
out of pull request runs in CI ([the artifact](../deployment.md#the-artifact)).

Before writing a component or browser test, read its section in
[component tests and journeys](testing-ui.md).

## Test queue

Local sessions, one per worktree, take turns to run the heavy tests, because tests that run at the
same time push each other past their timeouts. `pnpm test` and `pnpm test:browser` queue with any
arguments, `pnpm verify` takes one turn for both, `pnpm check:quick` takes one for its whole run, and
[`pnpm frames:check`](design-canvas.md#frame-check) queues before it builds the app. The queue (`scripts/test-queue.ts`) is a
SQLite file in the shared git folder. Turns go in arrival order, and a session whose process is
gone loses its place. CI does not queue.

- **Start a queued command once, in the background, and act on its exit.** It blocks until its tests
  finish. Never stop and restart it while it waits: that loses its place.
- **While it waits**, stderr has a `[test-queue]` line when it joins, when the sessions ahead change
  and when it takes the turn, and a heartbeat every 75 s. Every waiting line names the worktree and
  process ID of each session ahead, so a stuck one can be found.
- **For quick feedback**, `pnpm test:related <files>` and `pnpm exec vitest run <file>` run at once.

Local Vitest runs use at most 4 workers, which leaves room for other sessions' linting.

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
not wall time.

The browser limits are 5 s per test and 30 s of wall time for the tests together, from the first
start to the last end. They apply to each `pnpm test:browser` run: to each third of the suite on a
pull request and on `main`, and to the whole suite locally. Builds, the server start and the
warm-up do not count. The Playwright reporter in `scripts/lib/test-budget.ts` only warns when a run
exceeds either limit, in CI as a GitHub annotation. A failing assertion still fails the run the
first time.

**One browser timing never fails a run.** The `browser-median` workflow runs
`pnpm test:browser:median` on `main` every day, and by hand on any branch. It fails when a test's
median time over five runs is over 5 s. Make that test cheaper.

**Warm-up:** `browser-tests/warm-up.ts` renders Today once before the first test, because a fresh CI
runner compiles WebKit's shaders on the first render, which took longer than a tap may wait. Only
one-time startup belongs there, never a test's own steps.

`tests/start-workerd.ts` runs `workerd --version` once before Vitest's tests, because the first run
of a new `workerd` binary takes seconds on macOS and each worktree installs its own. Without it, that
cost lands in the 10 s start hook of `tests/worker-serves-web.test.ts`.

Timeouts sit above the budgets and only stop hangs: 15 s per `tooling` or `app` test, 5 s per
`worker` test, 15 s per browser test and 2 minutes per browser run.

## Browser shards

CI runs the browser suite in three shards, `pnpm test:browser --shard=<n>/3`. Each spec file runs
whole in one shard. `scripts/lib/browser-shards.ts` lists the spec files and gives them out from the
slowest to the fastest, each to the shard with the least test time so far. The times are in
`scripts/lib/browser-times.json`. A spec file without a recorded time counts as the average one, so a
new file gets a shard with nothing to add.

Refresh the times when a shard's test time drifts to more than 1.25 times another's, or after
adding or splitting a slow spec file:

1. Pick at least three recent full verify runs that passed and include the change; more is better,
   because one runner can take 1.5 times as long as another for the same tests:
   `scripts/gh.sh run list --workflow verify.yml --status success`.
2. Run `pnpm test:browser:times <run> <run> <run>`. It records each file's median from the logs of
   the browser jobs.
3. Commit `browser-times.json`.

A spec file that takes more than a third of the suite's test time cannot be balanced: split it.

## Report new tests

A pull request that adds tests lists them in its description, one line per file, with the
[tier](#tiers) and the time from a run of that file alone (`pnpm exec vitest run <file>`):

```markdown
Added tests:
- `scripts/x.test.ts`: tooling, 3 tests, 0.4 s; spawns git once
```

A file needs an entry when the diff from the merge base adds a `*.test.ts(x)` or `*.spec.ts(x)`
file, renames a non-test file to such a path, or edits or renames a test file so that it declares
more tests, [counted](pr-description.md#removed-tests) as for `Removed tests:`. Tests moved in from another
file, or a table split into separate tests, count. Name a renamed file by its new path.

`pnpm commit:check` fails the PR naming each file the list omits, and each entry whose text after
the path has no tier or no time, a number followed by `ms`, `s` or `min`. It does not run or time
the tests or compare the tier with the path, and rows added to a `test.each` table do not raise the
count: review catches those.
