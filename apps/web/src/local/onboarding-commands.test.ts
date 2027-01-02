import { expect, onTestFinished, test } from "vitest";
import type { AccountSession, CommandResult } from "./index";
import {
  dumpAccountStores,
  quotaExceeded,
  testAccountId,
} from "./test-support/account-stores";
import {
  commitForTest,
  freshStorage,
  openTestAccount,
  recordPeriodForTest,
} from "./test-support/fake-indexeddb";

async function openedAccount(
  options?: Parameters<typeof openTestAccount>[0],
): Promise<AccountSession> {
  const { account, close } = await openTestAccount(options);
  onTestFinished(close);
  return account;
}

const due = (isDue: boolean) => ({ kind: "read", value: { isDue } });

test("closing onboarding is remembered for that account on that device, and only for it", async () => {
  const storage = freshStorage();
  const account = await openedAccount({ storage });
  expect(await account.readOnboarding()).toEqual(due(true));

  await commitForTest(account.closeOnboarding());

  expect(await account.readOnboarding()).toEqual(due(false));
  const reopened = await openedAccount({ storage });
  expect(await reopened.readOnboarding()).toEqual(due(false));
  const other = await openedAccount({ storage, accountId: "account-test-2" });
  expect(await other.readOnboarding()).toEqual(due(true));
});

test("the record of closing outlives later commands, and closing again changes nothing", async () => {
  const storage = freshStorage();
  const account = await openedAccount({ storage });
  await commitForTest(account.closeOnboarding());
  await commitForTest(account.setCycleLength({ days: 28 }));
  await commitForTest(account.clearCycleLength());
  expect(await account.readOnboarding()).toEqual(due(false));

  const before = await dumpAccountStores(storage, testAccountId);
  expect(await account.closeOnboarding()).toMatchObject({
    kind: "committed",
    dataRevision: 3,
  });
  expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);
});

test.each<
  [string, (account: AccountSession) => Promise<CommandResult<unknown>>]
>([
  [
    "a recorded period",
    (account) => account.recordPeriodStart({ start: "2026-08-20" }),
  ],
  [
    "a usual period length",
    (account) => account.setUsualPeriodLength({ days: 5 }),
  ],
  ["a cycle length", (account) => account.setCycleLength({ days: 30 })],
])("an account with %s is not asked", async (_, record) => {
  const account = await openedAccount();
  await commitForTest(record(account));
  expect(await account.readOnboarding()).toEqual(due(false));
});

const lastDayAnswer = { id: "period-1", expectedRevision: 1, days: 5 };

test("the length and the last day it gives are saved in one write, or neither", async () => {
  const device = { failing: false };
  const storage = freshStorage();
  const account = await openedAccount({
    storage,
    probes: {
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
      },
    },
  });
  await recordPeriodForTest(account, ["2026-08-20"]);
  const before = await dumpAccountStores(storage, testAccountId);

  device.failing = true;
  expect(await account.setUsualPeriodLengthAndEnd(lastDayAnswer)).toMatchObject(
    { kind: "storage-failed" },
  );
  expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);

  device.failing = false;
  expect(await account.setUsualPeriodLengthAndEnd(lastDayAnswer)).toMatchObject(
    { kind: "committed", dataRevision: 2 },
  );
  expect(await dumpAccountStores(storage, testAccountId)).toMatchObject({
    periods: [
      { id: "period-1", revision: 2, start: "2026-08-20", end: "2026-08-24" },
    ],
    settings: [{ key: "usual-period-length", days: 5 }],
  });
});

test.each<
  [string, string, (account: AccountSession) => Promise<CommandResult<unknown>>]
>([
  [
    "changed",
    "stale-revision",
    (account) =>
      account.correctPeriodDates({
        id: "period-1",
        expectedRevision: 1,
        start: "2026-08-19",
      }),
  ],
  [
    "deleted",
    "stale-revision",
    (account) => account.deletePeriod({ id: "period-1", expectedRevision: 1 }),
  ],
  [
    "followed by a period the last day would overlap",
    "overlap",
    (account) => account.recordPeriodStart({ start: "2026-08-24" }),
  ],
])(
  "when the recorded period was %s, neither the length nor the last day is saved",
  async (_, reason, changeElsewhere) => {
    const storage = freshStorage();
    const account = await openedAccount({ storage });
    await recordPeriodForTest(account, ["2026-08-20"]);
    await commitForTest(changeElsewhere(account));
    const before = await dumpAccountStores(storage, testAccountId);

    expect(
      await account.setUsualPeriodLengthAndEnd(lastDayAnswer),
    ).toMatchObject({ kind: "conflict", reason });
    expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);
  },
);
