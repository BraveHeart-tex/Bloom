import { expect, onTestFinished, test } from "vitest";
import type { AccountSession, QueryResult } from "./index";
import {
  dumpAccountStores,
  testAccountId,
} from "./test-support/account-stores";
import { commitForTest, openTestAccount } from "./test-support/fake-indexeddb";

async function testAccount(options?: Parameters<typeof openTestAccount>[0]) {
  const opened = await openTestAccount(options);
  onTestFinished(opened.close);
  return opened;
}

const readLength = (account: AccountSession) =>
  new Promise<QueryResult<{ readonly days: number | undefined }>>((resolve) => {
    onTestFinished(account.observeUsualPeriodLength(resolve));
  });

test("A2.6 every whole number from 1 to 14 is saved over the last one, and clearing returns it to not set, with no recorded period changed", async () => {
  const { account, storage } = await testAccount();
  await commitForTest(account.recordPeriodStart({ start: "2026-06-01" }));
  const before = await dumpAccountStores(storage, testAccountId);
  expect(await readLength(account)).toMatchObject({
    value: { days: undefined },
  });

  for (let days = 1; days <= 14; days += 1) {
    await commitForTest(account.setUsualPeriodLength({ days }));
    expect(await readLength(account)).toMatchObject({ value: { days } });
  }
  const reopened = await testAccount({ storage });
  expect(await readLength(reopened.account)).toMatchObject({
    value: { days: 14 },
  });

  await commitForTest(account.clearUsualPeriodLength());
  expect(await readLength(account)).toMatchObject({
    value: { days: undefined },
  });
  const after = await dumpAccountStores(storage, testAccountId);
  expect(after.periods).toEqual(before.periods);
  expect(after.settings).toEqual(before.settings);
});

test.each([0, 15, -1, 5.5, NaN, Infinity])(
  "a usual period length of %d is refused and the set length stays",
  async (days) => {
    const { account } = await testAccount();
    await commitForTest(account.setUsualPeriodLength({ days: 5 }));
    expect(await account.setUsualPeriodLength({ days })).toEqual({
      kind: "invalid",
      reasons: [{ field: "days", code: "not-an-allowed-value" }],
    });
    expect(await readLength(account)).toMatchObject({ value: { days: 5 } });
  },
);
