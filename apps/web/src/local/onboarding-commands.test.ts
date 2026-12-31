import { expect, onTestFinished, test } from "vitest";
import type { AccountSession, CommandResult } from "./index";
import {
  dumpAccountStores,
  testAccountId,
} from "./test-support/account-stores";
import {
  commitForTest,
  freshStorage,
  openTestAccount,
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
