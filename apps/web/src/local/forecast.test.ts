import { gapId } from "@bloom/domain";
import type { PredictionPolicies } from "@bloom/domain";
import { day, localClock } from "@bloom/domain/test-support/calendar-dates";
import {
  availablePolicies,
  latestStartPolicies,
} from "@bloom/domain/test-support/prediction-policies";
import { expect, onTestFinished, test } from "vitest";
import { openAccountDatabase } from "./databases";
import type { AccountSession, CommandResult } from "./index";
import {
  dumpAccountStores,
  testAccountId,
} from "./test-support/account-stores";
import {
  commitForTest,
  openTestAccount,
  setSignedOutFenceForTest,
  storeContraceptionForTest,
} from "./test-support/fake-indexeddb";
import type { TestAccount } from "./test-support/fake-indexeddb";

type Command = (account: AccountSession) => Promise<CommandResult<unknown>>;

async function testAccount(options?: Parameters<typeof openTestAccount>[0]) {
  const opened = await openTestAccount({
    policies: availablePolicies,
    ...options,
  });
  onTestFinished(opened.close);
  return opened;
}

async function accountWithSnapshot(
  options?: Parameters<typeof openTestAccount>[0],
) {
  const opened = await testAccount(options);
  const { account } = opened;
  await commitForTest(
    account.recordPeriodStart({ start: "2026-06-01", end: "2026-06-05" }),
  );
  await commitForTest(
    account.recordPeriodStart({ start: "2026-08-01", end: "2026-08-05" }),
  );
  await commitForTest(account.setCycleLength({ days: 28 }));
  await commitForTest(account.setUsualPeriodLength({ days: 5 }));
  await commitForTest(account.markHistoryGap({ anchor: between }));
  await clearReminderIntent(opened);
  await account.readForecast();
  expect((await dump(opened)).forecastState).toHaveLength(4);
  return opened;
}

const between = {
  kind: "between",
  earlier: "period-1",
  later: "period-2",
} as const;
const afterLatest = { kind: "after-latest", latest: "period-2" } as const;

const dump = ({ storage }: TestAccount) =>
  dumpAccountStores(storage, testAccountId);

async function clearReminderIntent({ storage }: TestAccount) {
  const db = openAccountDatabase(storage, testAccountId);
  await db.reminderIntent.clear();
  db.close();
}

async function storePause({ storage }: TestAccount, paused: boolean) {
  const db = openAccountDatabase(storage, testAccountId);
  await db.settings.put({ key: "manual-prediction-pause", paused });
  db.close();
}

const period = { id: "period-2", expectedRevision: 1 };

test.each<[string, Command]>([
  ["record period start", (a) => a.recordPeriodStart({ start: "2026-08-30" })],
  ["set period end", (a) => a.setPeriodEnd({ ...period, end: "2026-08-04" })],
  ["clear period end", (a) => a.clearPeriodEnd(period)],
  [
    "correct period dates",
    (a) => a.correctPeriodDates({ ...period, start: "2026-08-02" }),
  ],
  ["delete period", (a) => a.deletePeriod(period)],
  ["mark gap", (a) => a.markHistoryGap({ anchor: afterLatest })],
  ["remove gap", (a) => a.removeHistoryGap({ id: gapId(between) })],
  ["change cycle length", (a) => a.setCycleLength({ days: 30 })],
  ["clear cycle length", (a) => a.clearCycleLength()],
  ["change usual period length", (a) => a.setUsualPeriodLength({ days: 6 })],
  ["clear usual period length", (a) => a.clearUsualPeriodLength()],
  [
    "set usual period length and last day",
    (a) => a.setUsualPeriodLengthAndEnd({ ...period, days: 6 }),
  ],
])(
  "A5.5 %s discards the snapshot and marks reminders pending",
  async (_, run) => {
    const opened = await accountWithSnapshot();
    await commitForTest(opened.account.answerNotYet());
    await commitForTest(run(opened.account));
    const { forecastState, reminderIntent } = await dump(opened);
    expect(forecastState).toEqual([]);
    expect(reminderIntent).toEqual([
      { key: "reminders", dirty: true, dataRevision: 6 },
    ]);
  },
);

test.each<[string, Command]>([
  ["cycle length", (a) => a.setCycleLength({ days: 28 })],
  ["usual period length", (a) => a.setUsualPeriodLength({ days: 5 })],
])(
  "A5.5 setting the first %s discards the snapshot and marks reminders pending",
  async (_, run) => {
    const opened = await testAccount();
    await opened.account.readForecast();
    expect((await dump(opened)).forecastState).toHaveLength(4);
    await commitForTest(run(opened.account));
    const { forecastState, reminderIntent } = await dump(opened);
    expect(forecastState).toEqual([]);
    expect(reminderIntent).toMatchObject([{ dirty: true }]);
  },
);

test.each<[string, Command]>([
  ["an overlapping start", (a) => a.recordPeriodStart({ start: "2026-08-03" })],
  [
    "a stale delete",
    (a) => a.deletePeriod({ id: "period-2", expectedRevision: 9 }),
  ],
  ["an unknown gap", (a) => a.removeHistoryGap({ id: "unknown" })],
  ["a cycle length out of range", (a) => a.setCycleLength({ days: 91 })],
])("%s is refused and keeps the snapshot", async (_, run) => {
  const opened = await accountWithSnapshot();
  const before = await dump(opened);
  expect((await run(opened.account)).kind).not.toBe("committed");
  expect(await dump(opened)).toEqual(before);
});

test("a command that fails before it commits keeps the snapshot", async () => {
  let fail = false;
  const opened = await accountWithSnapshot({
    probes: {
      beforeCommit: () => {
        if (fail) {
          throw new Error("injected failure");
        }
      },
    },
  });
  const before = await dump(opened);
  fail = true;
  expect(await opened.account.deletePeriod(period)).toMatchObject({
    kind: "storage-failed",
  });
  expect(await dump(opened)).toEqual(before);
});

test("saving an observation or an encounter keeps the snapshot", async () => {
  const opened = await accountWithSnapshot();
  const { account } = opened;
  const { forecastState } = await dump(opened);
  const date = "2026-08-10";
  await commitForTest(
    account.setObservationField({ date, field: "flow", value: "light" }),
  );
  await commitForTest(account.setSexualActivityVisibility({ enabled: true }));
  await commitForTest(account.addEncounter({ date }));
  expect((await dump(opened)).forecastState).toEqual(forecastState);
});

test("the query publishes its results with their data revision and changes nothing else", async () => {
  const opened = await testAccount();
  await commitForTest(
    opened.account.recordPeriodStart({ start: "2026-08-01" }),
  );
  const before = await dump(opened);

  const forecast = await opened.account.readForecast();

  expect(forecast).toMatchObject({
    kind: "read",
    value: {
      expectedPeriod: {
        kind: "available",
        estimate: {
          start: "2026-09-09",
          end: "2026-09-13",
          later: [
            { start: "2026-10-07", end: "2026-10-11" },
            { start: "2026-11-04", end: "2026-11-08" },
          ],
        },
        provenance: {
          policyId: "test-policy-expected-period",
          policyVersion: 1,
          referenceDate: "2026-08-31",
          inputDataRevision: 1,
        },
      },
    },
  });
  if (forecast.kind !== "read") throw new Error(forecast.kind);
  const { forecastState, ...rest } = await dump(opened);
  expect({ ...rest, forecastState: [] }).toEqual(before);
  expect({
    ...Object.fromEntries(
      (forecastState as readonly { output: string; result: unknown }[]).map(
        ({ output, result }) => [output, result],
      ),
    ),
    isContraceptionSet: false,
  }).toEqual(forecast.value);
});

test("the query evaluates the recorded periods, gaps and set lengths", async () => {
  const seen: unknown[] = [];
  const { expectedPeriod } = availablePolicies;
  const { account } = await accountWithSnapshot({
    policies: {
      ...availablePolicies,
      expectedPeriod: {
        ...expectedPeriod,
        evaluate: (input) => {
          seen.push(input);
          return expectedPeriod.evaluate(input);
        },
      },
    },
  });
  await account.readForecast();
  expect(seen.at(-1)).toMatchObject({
    periodHistory: [{ id: "period-1" }, { id: "period-2" }],
    gaps: [{ anchor: { kind: "between" } }],
    setCycleLength: 28,
    usualPeriodLength: 5,
    referenceDate: "2026-08-31",
  });
});

test("a snapshot from another policy version is discarded, marks reminders pending and is never returned", async () => {
  const old = await accountWithSnapshot();
  await commitForTest(old.account.answerNotYet());
  expect((await dump(old)).reminderIntent).toEqual([]);
  const policies: PredictionPolicies = {
    ...availablePolicies,
    expectedPeriod: {
      ...availablePolicies.expectedPeriod,
      version: 2,
      evaluate: () => ({ kind: "unavailable", reason: "incomplete-history" }),
    },
  };
  const updated = await testAccount({ storage: old.storage, policies });
  const unavailable = { kind: "unavailable", reason: "incomplete-history" };

  const forecast = await updated.account.readForecast();
  expect(forecast).toMatchObject({ value: { expectedPeriod: unavailable } });
  expect(forecast).not.toHaveProperty("value.notYetOn");
  const { forecastState, reminderIntent, meta } = await dump(updated);
  expect(forecastState).toContainEqual({
    output: "expectedPeriod",
    policyId: "test-policy-expected-period",
    policyVersion: 2,
    inputDataRevision: 5,
    result: unavailable,
  });
  expect(reminderIntent).toEqual([
    { key: "reminders", dirty: true, dataRevision: 5 },
  ]);
  expect(meta).toMatchObject([{ dataRevision: 5 }]);
});

test("a snapshot stored under an output's old name is discarded, and the query still returns a result", async () => {
  const opened = await accountWithSnapshot();
  const db = openAccountDatabase(opened.storage, testAccountId);
  await db.forecastState.update("expectedPeriod", {
    output: "possibleStartWindow",
  });
  db.close();
  expect((await dump(opened)).forecastState).toContainEqual(
    expect.objectContaining({ output: "possibleStartWindow" }),
  );

  const forecast = await opened.account.readForecast();

  expect(forecast).toMatchObject({
    kind: "read",
    value: { expectedPeriod: { kind: "available" } },
  });
  if (forecast.kind !== "read") throw new Error(forecast.kind);
  const { forecastState = [] } = await dump(opened);
  expect(
    [
      ...(forecastState as readonly { output: string }[]).map(
        ({ output }) => output,
      ),
      "isContraceptionSet",
    ].toSorted(),
  ).toEqual(Object.keys(forecast.value).toSorted());
});

test("A5.3 after a pause ends the query evaluates current data, not the snapshot from before the pause", async () => {
  let now = localClock("2026-08-31", "12:00", "UTC");
  const opened = await accountWithSnapshot({
    clock: {
      epochMilliseconds: () => now.epochMilliseconds(),
      timeZone: () => now.timeZone(),
    },
  });
  const { account } = opened;

  await storePause(opened, true);
  const paused = { kind: "paused", reason: "manual-pause" };
  expect(await account.readForecast()).toEqual({
    kind: "read",
    value: {
      expectedPeriod: paused,
      estimatedOvulationDate: paused,
      fertileWindowEstimate: paused,
      estimatedCyclePhase: paused,
      isContraceptionSet: false,
    },
  });

  now = localClock("2026-09-20", "12:00", "UTC");
  await commitForTest(account.recordPeriodStart({ start: "2026-09-19" }));
  await storePause(opened, false);
  expect(await account.readForecast()).toMatchObject({
    value: {
      expectedPeriod: {
        estimate: { start: day("2026-09-29"), end: day("2026-10-03") },
        provenance: { referenceDate: "2026-09-20", inputDataRevision: 6 },
      },
    },
  });
});

test("a result overtaken by a command is not published, and the query returns one for the new revision", async () => {
  const published: number[] = [];
  let overtake: (() => Promise<void>) | undefined;
  const opened = await testAccount({
    probes: {
      beforePublish: async () => {
        published.push((await dump(opened)).forecastState?.length ?? -1);
        const run = overtake;
        overtake = undefined;
        await run?.();
      },
    },
  });
  const otherTab = await testAccount({ storage: opened.storage });
  overtake = () =>
    commitForTest(otherTab.account.recordPeriodStart({ start: "2026-08-20" }));

  expect(await opened.account.readForecast()).toMatchObject({
    value: { expectedPeriod: { provenance: { inputDataRevision: 1 } } },
  });
  expect(published).toEqual([0, 0]);
  expect((await dump(opened)).forecastState).toMatchObject(
    Array.from({ length: 4 }, () => ({ inputDataRevision: 1 })),
  );
});

test("after sign-out the query publishes nothing, also when sign-out overtakes it", async () => {
  let overtake = () => Promise.resolve();
  const opened = await testAccount({
    probes: { beforePublish: () => overtake() },
  });
  overtake = () => setSignedOutFenceForTest(opened.storage, testAccountId);

  expect(await opened.account.readForecast()).toEqual({ kind: "fenced" });
  expect(await opened.account.readForecast()).toEqual({ kind: "fenced" });
  expect((await dump(opened)).forecastState).toEqual([]);
});

test("a session that ends while the query publishes returns fenced and publishes nothing", async () => {
  let endSession = (): void => undefined;
  const opened = await testAccount({
    probes: {
      afterPublishWrites: () => {
        endSession();
      },
    },
  });
  const before = await dump(opened);
  endSession = opened.store.close;

  expect(await opened.account.readForecast()).toEqual({ kind: "fenced" });
  expect(await dump(opened)).toEqual(before);
});

async function latePeriod(options?: Parameters<typeof openTestAccount>[0]) {
  const opened = await testAccount({
    policies: latestStartPolicies,
    ...options,
  });
  await commitForTest(
    opened.account.recordPeriodStart({
      start: "2026-08-01",
      end: "2026-08-05",
    }),
  );
  await clearReminderIntent(opened);
  return opened;
}

test("A5.4 Not yet stores the answer and its local date, and changes nothing else", async () => {
  const opened = await latePeriod({
    clock: localClock("2026-08-31", "23:30", "America/New_York"),
  });
  const { account } = opened;
  const unanswered = await account.readForecast();
  expect(unanswered).toMatchObject({
    value: { expectedPeriod: { estimate: { daysLate: 2 } } },
  });
  expect(unanswered).not.toHaveProperty("value.notYetOn");
  const before = await dump(opened);

  expect(await account.answerNotYet()).toEqual({
    kind: "committed",
    dataRevision: 1,
    value: { date: "2026-08-31" },
  });

  const { forecastState = [], ...rest } = await dump(opened);
  const isAnswer = (row: unknown) =>
    (row as { output: string }).output === "check-in";
  expect(forecastState.filter(isAnswer)).toEqual([
    { output: "check-in", answer: "not-yet", date: "2026-08-31" },
  ]);
  expect({
    ...rest,
    forecastState: forecastState.filter((row) => !isAnswer(row)),
  }).toEqual(before);
});

test("the Not yet answer is returned on every later read, also after the account is reopened, until a newer answer", async () => {
  const opened = await latePeriod();
  await opened.account.readForecast();
  await commitForTest(opened.account.answerNotYet());
  const answered = { value: { notYetOn: "2026-08-31" } };
  expect(await opened.account.readForecast()).toMatchObject(answered);
  expect(await opened.account.readForecast()).toMatchObject(answered);
  opened.close();

  const reopened = await testAccount({
    storage: opened.storage,
    policies: latestStartPolicies,
    clock: localClock("2026-09-01", "12:00", "UTC"),
  });
  expect(await reopened.account.readForecast()).toMatchObject({
    value: {
      ...answered.value,
      expectedPeriod: { estimate: { start: "2026-08-29", daysLate: 3 } },
    },
  });
  expect((await dump(reopened)).reminderIntent).toEqual([]);

  await commitForTest(reopened.account.answerNotYet());
  expect(await reopened.account.readForecast()).toMatchObject({
    value: { notYetOn: "2026-09-01" },
  });
});

test.each([
  { context: {}, isContraceptionSet: false },
  { context: { status: "using" }, isContraceptionSet: true },
  { context: { status: "not-using" }, isContraceptionSet: true },
] as const)(
  "the forecast says whether contraception is set: $context.status",
  async ({ context, isContraceptionSet }) => {
    const { account, storage } = await testAccount();
    await storeContraceptionForTest(storage, context);

    expect(await account.readForecast()).toMatchObject({
      kind: "read",
      value: { isContraceptionSet },
    });
  },
);
