import { describe, expect, onTestFinished, test } from "vitest";
import { day } from "@bloom/domain/test-support/calendar-dates";
import { isUpdateHeld } from "../pwa/update-hold.ts";
import type { AccountSession, CommandResult, LocalStore } from "./index";
import type { IndexedDbAccess } from "./databases";
import {
  dumpAccountStores,
  quotaExceeded,
  testAccountId,
} from "./test-support/account-stores";
import {
  commitForTest,
  openTestAccount,
  setSignedOutFenceForTest,
} from "./test-support/fake-indexeddb";

const commands: readonly (readonly [
  string,
  (account: AccountSession, gapId: string) => Promise<CommandResult<unknown>>,
])[] = [
  ["record period start", (a) => a.recordPeriodStart({ start: "2026-07-20" })],
  [
    "set period end",
    (a) =>
      a.setPeriodEnd({
        id: "period-1",
        expectedRevision: 1,
        end: "2026-06-18",
      }),
  ],
  [
    "clear period end",
    (a) => a.clearPeriodEnd({ id: "period-1", expectedRevision: 1 }),
  ],
  [
    "correct period dates",
    (a) =>
      a.correctPeriodDates({
        id: "period-1",
        expectedRevision: 1,
        start: "2026-06-13",
      }),
  ],
  [
    "delete period",
    (a) => a.deletePeriod({ id: "period-1", expectedRevision: 1 }),
  ],
  [
    "set observation field",
    (a) =>
      a.setObservationField({
        date: "2026-06-14",
        field: "flow",
        value: "light",
      }),
  ],
  [
    "clear observation field",
    (a) => a.clearObservationField({ date: "2026-06-14", field: "flow" }),
  ],
  [
    "undo observation change",
    (a) =>
      a.undoObservationChange({
        changeRevision: 4,
        before: { date: day("2026-06-14"), flow: "light" },
      }),
  ],
  [
    "mark history gap",
    (a) =>
      a.markHistoryGap({
        anchor: { kind: "after-latest", latest: "period-1" },
      }),
  ],
  ["remove history gap", (a, gapId) => a.removeHistoryGap({ id: gapId })],
  ["add encounter", (a) => a.addEncounter({ date: "2026-06-14" })],
  [
    "edit encounter",
    (a) =>
      a.editEncounter({
        id: "period-2",
        expectedRevision: 1,
        details: { ownOrgasm: "no" },
      }),
  ],
  [
    "delete encounter",
    (a) => a.deleteEncounter({ id: "period-2", expectedRevision: 1 }),
  ],
  [
    "set sexual-activity visibility",
    (a) => a.setSexualActivityVisibility({ enabled: false }),
  ],
  ["set usual period length", (a) => a.setUsualPeriodLength({ days: 5 })],
  ["clear usual period length", (a) => a.clearUsualPeriodLength()],
  ["set cycle length", (a) => a.setCycleLength({ days: 28 })],
  ["clear cycle length", (a) => a.clearCycleLength()],
  ["close onboarding", (a) => a.closeOnboarding()],
  ["answer Not yet", (a) => a.answerNotYet()],
];

interface Probed {
  readonly gapId: string;
  readonly account: AccountSession;
  readonly store: LocalStore;
  readonly storage: IndexedDbAccess;
  readonly hooks: {
    afterValidation: () => Promise<void>;
    beforeCommit: () => void;
  };
}

async function probedAccount(): Promise<Probed> {
  const hooks = {
    afterValidation: () => Promise.resolve(),
    beforeCommit: () => undefined,
  };
  const opened = await openTestAccount({
    probes: {
      afterValidation: () => hooks.afterValidation(),
      beforeCommit: () => {
        hooks.beforeCommit();
      },
    },
  });
  onTestFinished(opened.close);
  await commitForTest(
    opened.account.recordPeriodStart({ start: "2026-06-14" }),
  );
  await commitForTest(
    opened.account.setSexualActivityVisibility({ enabled: true }),
  );
  await commitForTest(opened.account.addEncounter({ date: "2026-06-14" }));
  const marked = await opened.account.markHistoryGap({
    anchor: { kind: "before-earliest", earliest: "period-1" },
  });
  if (marked.kind !== "committed") throw new Error(marked.kind);
  return { ...opened, gapId: marked.value.id, hooks };
}

describe("fence", () => {
  test.each(commands)(
    "%s returns fenced and writes nothing when the fence is set after validation",
    async (_, command) => {
      const { account, gapId, storage, store, hooks } = await probedAccount();
      const before = await dumpAccountStores(storage, testAccountId);
      hooks.afterValidation = () =>
        setSignedOutFenceForTest(storage, testAccountId);

      expect(await command(account, gapId)).toEqual({ kind: "fenced" });

      const after = await dumpAccountStores(storage, testAccountId);
      expect(after.periods).toEqual(before.periods);
      expect(after.historyGaps).toEqual(before.historyGaps);
      expect(after.dailyObservations).toEqual(before.dailyObservations);
      expect(after.encounters).toEqual(before.encounters);
      expect(after.settings).toEqual(before.settings);
      expect(after.forecastState).toEqual(before.forecastState);
      expect(after.reminderIntent).toEqual(before.reminderIntent);
      expect(after.meta).toEqual(
        (before.meta ?? []).map((meta) => ({
          ...(meta as object),
          signedOut: true,
          accessVersion: 1,
        })),
      );
      expect(await account.readStatus()).toEqual({ kind: "fenced" });
      expect(await store.openAccount(testAccountId)).toEqual({
        kind: "fenced",
      });
    },
  );

  test.each(commands)(
    "%s returns fenced and writes nothing when the active account changes after validation",
    async (_, command) => {
      const { account, gapId, storage, store, hooks } = await probedAccount();
      const before = await dumpAccountStores(storage, testAccountId);
      hooks.afterValidation = async () => {
        const other = await store.openAccount("account-test-2");
        if (other.kind === "opened") {
          onTestFinished(other.account.close);
        }
      };

      expect(await command(account, gapId)).toEqual({ kind: "fenced" });

      expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);
    },
  );
});

test.each(["committed", "storage-failed"])(
  "an app update is held until a command ends as %s",
  async (kind) => {
    const { account, hooks } = await probedAccount();
    const held: boolean[] = [];
    hooks.beforeCommit = () => {
      held.push(isUpdateHeld());
      if (kind === "storage-failed") quotaExceeded();
    };

    const result = await account.recordPeriodStart({ start: "2026-07-20" });

    expect(result.kind).toBe(kind);
    expect(held).toEqual([true]);
    expect(isUpdateHeld()).toBe(false);
  },
);

describe("storage failure", () => {
  test.each(commands)(
    "%s returns storage-failed with a safe code and leaves every store unchanged",
    async (_, command) => {
      const { account, gapId, storage, hooks } = await probedAccount();
      const before = await dumpAccountStores(storage, testAccountId);
      hooks.beforeCommit = quotaExceeded;

      expect(await command(account, gapId)).toEqual({
        kind: "storage-failed",
        code: "quota-exceeded",
      });

      expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);
    },
  );

  test.each([
    ["TypeError", new TypeError("injected"), "unexpected"],
    [
      "ConstraintError",
      new DOMException("injected", "ConstraintError"),
      "unexpected",
    ],
    ["AbortError", new DOMException("injected", "AbortError"), "interrupted"],
    [
      "TransactionInactiveError",
      new DOMException("injected", "TransactionInactiveError"),
      "interrupted",
    ],
    [
      "PrematureCommitError",
      new DOMException("injected", "PrematureCommitError"),
      "interrupted",
    ],
  ])(
    "a command that throws %s returns only its safe code and leaves every store unchanged",
    async (_, error, code) => {
      const { account, storage, hooks } = await probedAccount();
      const before = await dumpAccountStores(storage, testAccountId);
      hooks.beforeCommit = () => {
        throw error;
      };

      expect(await account.recordPeriodStart({ start: "2026-07-20" })).toEqual({
        kind: "storage-failed",
        code,
      });

      expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);
    },
  );
});
