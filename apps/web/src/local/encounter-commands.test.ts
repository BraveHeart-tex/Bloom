import * as fc from "fast-check";
import { describe, expect, onTestFinished, test } from "vitest";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { sexualEncounters } from "@bloom/domain/test-support/logging-records";
import type { AccountSession } from "./index";
import {
  dumpAccountStores,
  testAccountId,
} from "./test-support/account-stores";
import { commitForTest, openTestAccount } from "./test-support/fake-indexeddb";
import type { TestAccount } from "./test-support/fake-indexeddb";

const date = "2026-06-10";
const staleRevision = { kind: "conflict", reason: "stale-revision" };
const sectionDisabled = { kind: "conflict", reason: "section-disabled" };

async function testAccount(
  options: Parameters<typeof openTestAccount>[0] = {},
): Promise<TestAccount> {
  const opened = await openTestAccount(options);
  onTestFinished(opened.close);
  return opened;
}

async function enabledAccount(
  options: Parameters<typeof openTestAccount>[0] = {},
): Promise<TestAccount> {
  const opened = await testAccount(options);
  await commitForTest(
    opened.account.setSexualActivityVisibility({ enabled: true }),
  );
  return opened;
}

async function added(
  account: AccountSession,
  input: Parameters<AccountSession["addEncounter"]>[0],
) {
  const result = await account.addEncounter(input);
  if (result.kind !== "committed") throw new Error(result.kind);
  return result.value;
}

const dump = ({ storage }: TestAccount) =>
  dumpAccountStores(storage, testAccountId);

describe("encounter commands", () => {
  test("A3.3 encounters on one date stay independent through add, edit and delete", async () => {
    const opened = await enabledAccount();
    const { account } = opened;
    const dateOnly = await added(account, { date });
    const answered = await added(account, {
      date,
      activityLabel: "solo",
      ownOrgasm: "no",
      reportedProtectionMethods: ["no-method-used"],
    });
    const edited = await added(account, { date, ownOrgasm: "unsure" });
    expect((await dump(opened)).encounters).toEqual([
      { id: "period-1", revision: 1, addedRevision: 2, date },
      {
        id: "period-2",
        revision: 1,
        addedRevision: 3,
        date,
        activityLabel: "solo",
        ownOrgasm: "no",
        reportedProtectionMethods: ["no-method-used"],
      },
      {
        id: "period-3",
        revision: 1,
        addedRevision: 4,
        date,
        ownOrgasm: "unsure",
      },
    ]);

    await commitForTest(
      account.editEncounter({
        id: edited.id,
        expectedRevision: 1,
        details: { reportedProtectionMethods: ["condom", "patch"] },
      }),
    );
    await commitForTest(
      account.deleteEncounter({ id: answered.id, expectedRevision: 1 }),
    );

    expect((await dump(opened)).encounters).toEqual([
      dateOnly,
      {
        id: edited.id,
        revision: 2,
        addedRevision: 4,
        date,
        reportedProtectionMethods: ["condom", "patch"],
      },
    ]);
  });

  test("any mix of omitted and explicit answers reads back unchanged after a reopen", async () => {
    await fc.assert(
      fc.property(
        fc.array(sexualEncounters(), { minLength: 1, maxLength: 4 }),
        async (encounters) => {
          const { account, storage, close } = await openTestAccount({
            clock: localClock("9999-12-31", "12:00", "UTC"),
          });
          await commitForTest(
            account.setSexualActivityVisibility({ enabled: true }),
          );
          for (const encounter of encounters) await added(account, encounter);
          close();
          const stored = await dumpAccountStores(storage, testAccountId);
          expect(stored.encounters).toEqual(
            encounters.map((encounter, index) => ({
              id: `period-${String(index + 1)}`,
              revision: 1,
              addedRevision: index + 2,
              ...encounter,
            })),
          );
        },
      ),
      { numRuns: 40 },
    );
  });

  test("an invalid answer is refused on add and edit and writes nothing", async () => {
    const opened = await enabledAccount();
    const { account } = opened;
    const { id } = await added(account, { date });
    const before = await dump(opened);
    const details = {
      reportedProtectionMethods: ["condom", "no-method-used"],
    } as const;

    expect(await account.addEncounter({ date, ...details })).toMatchObject({
      kind: "invalid",
      reasons: [{ field: "reportedProtectionMethods" }],
    });
    expect(
      await account.editEncounter({ id, expectedRevision: 1, details }),
    ).toMatchObject({
      kind: "invalid",
      reasons: [{ field: "reportedProtectionMethods" }],
    });
    expect(await dump(opened)).toEqual(before);
  });

  test("a new encounter after device-local today is refused although UTC has reached its date, and today's is saved", async () => {
    const opened = await enabledAccount({
      clock: localClock(date, "23:30", "America/Los_Angeles"),
    });
    const before = await dump(opened);

    expect(await opened.account.addEncounter({ date: "2026-06-11" })).toEqual({
      kind: "invalid",
      reasons: [{ field: "date", code: "after-today" }],
    });
    expect(await dump(opened)).toEqual(before);

    expect(await opened.account.addEncounter({ date })).toMatchObject({
      kind: "committed",
    });
  });

  test("a stored encounter can be edited when device-local today moves before it", async () => {
    const { account, storage } = await enabledAccount();
    const { id } = await added(account, { date });
    const earlier = await testAccount({
      storage,
      clock: localClock("2026-06-09", "12:00", "UTC"),
    });

    expect(
      await earlier.account.editEncounter({
        id,
        expectedRevision: 1,
        details: { ownOrgasm: "yes" },
      }),
    ).toMatchObject({ kind: "committed", value: { date, ownOrgasm: "yes" } });
  });

  test("a stale edit or delete leaves another tab's change", async () => {
    const opened = await enabledAccount();
    const { account, storage } = opened;
    const { id } = await added(account, { date });
    const otherTab = await testAccount({ storage });
    await commitForTest(
      otherTab.account.editEncounter({
        id,
        expectedRevision: 1,
        details: { ownOrgasm: "no" },
      }),
    );
    const before = await dump(opened);

    const stale = { id, expectedRevision: 1 };
    expect(await account.editEncounter({ ...stale, details: {} })).toEqual(
      staleRevision,
    );
    expect(await account.deleteEncounter(stale)).toEqual(staleRevision);
    expect(await dump(opened)).toEqual(before);

    await commitForTest(
      otherTab.account.deleteEncounter({ id, expectedRevision: 2 }),
    );
    expect(
      await account.editEncounter({ id, expectedRevision: 2, details: {} }),
    ).toEqual(staleRevision);
    expect((await dump(opened)).encounters).toEqual([]);
  });

  test("A3.5 encounter commands change no other record, only the revision and reminder marker", async () => {
    const opened = await enabledAccount();
    const { account } = opened;
    await commitForTest(account.recordPeriodStart({ start: date }));
    await commitForTest(
      account.markHistoryGap({
        anchor: { kind: "before-earliest", earliest: "period-1" },
      }),
    );
    await commitForTest(
      account.setObservationField({ date, field: "flow", value: "light" }),
    );
    const before = await dump(opened);

    const { id } = await added(account, {
      date,
      reportedProtectionMethods: ["contraceptive-pill"],
    });
    await commitForTest(
      account.editEncounter({
        id,
        expectedRevision: 1,
        details: { reportedProtectionMethods: ["implant"] },
      }),
    );
    await commitForTest(account.deleteEncounter({ id, expectedRevision: 2 }));

    expect(await dump(opened)).toEqual({
      ...before,
      meta: before.meta?.map((meta) => ({
        ...(meta as object),
        dataRevision: 7,
      })),
      reminderIntent: [{ key: "reminders", dirty: true, dataRevision: 7 }],
    });
  });
});

test("with no saved setting, an encounter can be added", async () => {
  const { account } = await testAccount();
  expect(await account.addEncounter({ date })).toMatchObject({
    kind: "committed",
  });
});

describe("a disabled section", () => {
  test("stays off after a reopen, and refuses add, edit and delete", async () => {
    const first = await testAccount();
    const { id } = await added(first.account, { date });
    await commitForTest(
      first.account.setSexualActivityVisibility({ enabled: false }),
    );
    const opened = await testAccount({ storage: first.storage });
    const { account } = opened;
    const before = await dump(opened);

    const edit = { id, expectedRevision: 1 };
    expect(await account.addEncounter({ date })).toEqual(sectionDisabled);
    expect(await account.editEncounter({ ...edit, details: {} })).toEqual(
      sectionDisabled,
    );
    expect(await account.deleteEncounter(edit)).toEqual(sectionDisabled);
    expect(await dump(opened)).toEqual(before);
  });

  test("refuses a command that another tab's disabling overtakes after validation", async () => {
    let overtake = () => Promise.resolve();
    const opened = await enabledAccount({
      probes: { afterValidation: () => overtake() },
    });
    const otherTab = await testAccount({ storage: opened.storage });
    overtake = () =>
      commitForTest(
        otherTab.account.setSexualActivityVisibility({ enabled: false }),
      );

    expect(await opened.account.addEncounter({ date })).toEqual(
      sectionDisabled,
    );
    expect((await dump(opened)).encounters).toEqual([]);
  });
});
