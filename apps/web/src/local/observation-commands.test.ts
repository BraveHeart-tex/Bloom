import * as fc from "fast-check";
import { describe, expect, onTestFinished, test } from "vitest";
import {
  addDays,
  energyValues,
  flowValues,
  moodValues,
  spottingValues,
} from "@bloom/domain";
import type { DailyObservation } from "@bloom/domain";
import {
  clockAt,
  day,
  localClock,
} from "@bloom/domain/test-support/calendar-dates";
import {
  dischargeAnswers,
  mixedDischargeSets,
  selections,
  symptomRecords,
} from "@bloom/domain/test-support/logging-records";
import type { AccountSession, CommandResult } from "./index";
import {
  dumpAccountStores,
  testAccountId,
} from "./test-support/account-stores";
import {
  commitForTest,
  holdAccountStores,
  openTestAccount,
} from "./test-support/fake-indexeddb";
import type { TestAccount } from "./test-support/fake-indexeddb";

type ObservationField = Parameters<
  AccountSession["clearObservationField"]
>[0]["field"];
type ObservationChange = Extract<
  Awaited<ReturnType<AccountSession["setObservationField"]>>,
  { readonly kind: "committed" }
>["value"];

const date = day("2026-06-10");
const staleRevision = { kind: "conflict", reason: "stale-revision" };

async function testAccount(
  options: Parameters<typeof openTestAccount>[0] = {},
): Promise<TestAccount> {
  const opened = await openTestAccount(options);
  onTestFinished(opened.close);
  return opened;
}

async function changed(
  command: Promise<CommandResult<ObservationChange>>,
): Promise<ObservationChange> {
  const result = await command;
  if (result.kind !== "committed") throw new Error(result.kind);
  return result.value;
}

async function stored(account: AccountSession, on = date) {
  const result = await account.readObservation(on);
  if (result.kind !== "read") throw new Error(result.kind);
  return result.value;
}

async function recorded(
  account: AccountSession,
  on = date,
): Promise<DailyObservation> {
  const { revision, ...observation } = (await stored(account, on)) ?? {
    revision: undefined,
  };
  return revision === undefined
    ? { date: on }
    : (observation as DailyObservation);
}

const days = fc.nat(3).map((offset) => addDays(date, offset));
const fieldValues = fc.oneof(
  fc.record({
    field: fc.constant("flow" as const),
    value: fc.constantFrom(...flowValues),
  }),
  fc.record({
    field: fc.constant("spotting" as const),
    value: fc.constantFrom(...spottingValues),
  }),
  fc.record({
    field: fc.constant("symptoms" as const),
    value: symptomRecords(),
  }),
  fc.record({
    field: fc.constant("mood" as const),
    value: selections(moodValues),
  }),
  fc.record({
    field: fc.constant("energy" as const),
    value: fc.constantFrom(...energyValues),
  }),
  fc.record({
    field: fc.constant("discharge" as const),
    value: dischargeAnswers(),
  }),
);
const changes = fc.record({
  date: days,
  clear: fc.boolean(),
  choice: fieldValues,
});
type Change = typeof changes extends fc.Arbitrary<infer C> ? C : never;
const sequences = fc.array(changes, { minLength: 1, maxLength: 10 });

async function apply(
  account: AccountSession,
  change: Change,
): Promise<ObservationChange> {
  const edit = {
    date: change.date,
    expectedRevision: (await stored(account, change.date))?.revision,
  };
  return changed(
    change.clear
      ? account.clearObservationField({ ...edit, field: change.choice.field })
      : account.setObservationField({
          ...edit,
          ...change.choice,
        }),
  );
}

function withChange(
  before: DailyObservation,
  { clear, choice }: Change,
): DailyObservation {
  return { ...before, [choice.field]: clear ? undefined : choice.value };
}

describe("setting and clearing a field", () => {
  test("A3.1 any sequence stores exactly the chosen values, leaves other fields alone and reads back after a reopen", async () => {
    await fc.assert(
      fc.property(sequences, async (sequence) => {
        const { account, storage, close } = await openTestAccount();
        const expected = new Map<string, DailyObservation>();
        for (const change of sequence) {
          await apply(account, change);
          expected.set(
            change.date,
            withChange(
              expected.get(change.date) ?? { date: change.date },
              change,
            ),
          );
        }
        close();
        const reopened = await openTestAccount({ storage });
        for (const [on, observation] of expected) {
          expect(await recorded(reopened.account, day(on))).toEqual(
            observation,
          );
        }
        reopened.close();
      }),
      { numRuns: 60 },
    );
  });

  test("each change commits with the next data revision and marks reminders dirty in the same write", async () => {
    const { account } = await testAccount();

    expect(
      await account.setObservationField({
        date,
        field: "flow",
        value: "light",
      }),
    ).toMatchObject({
      kind: "committed",
      dataRevision: 1,
      value: { observation: { date, flow: "light", revision: 1 } },
    });
    expect(await account.readStatus()).toEqual({
      kind: "read",
      value: { dataRevision: 1, reminderDirty: true },
    });
  });

  test("A3.2 a discharge set mixing an exclusive answer with another choice is invalid, changing nothing", async () => {
    const { account, storage } = await testAccount();
    const { observation } = await changed(
      account.setObservationField({
        date,
        field: "discharge",
        value: ["sticky"],
      }),
    );
    const stores = await holdAccountStores(storage, testAccountId);
    onTestFinished(stores.close);
    const before = await stores.dump();

    await fc.assert(
      fc.property(mixedDischargeSets(), async (value) => {
        expect(
          await account.setObservationField({
            date,
            expectedRevision: observation?.revision,
            field: "discharge",
            value: value as unknown as ["not-sure"],
          }),
        ).toEqual({
          kind: "invalid",
          reasons: [{ field: "discharge", code: "mixed-exclusive-set" }],
        });
        expect(await stores.dump()).toEqual(before);
      }),
      { numRuns: 30 },
    );
  });

  test("clearing the last recorded field deletes the observation", async () => {
    const { account, storage } = await testAccount();
    const { observation } = await changed(
      account.setObservationField({ date, field: "energy", value: "low" }),
    );

    await commitForTest(
      account.clearObservationField({
        date,
        expectedRevision: observation?.revision,
        field: "energy",
      }),
    );

    expect(await stored(account)).toBeUndefined();
    const { dailyObservations } = await dumpAccountStores(
      storage,
      testAccountId,
    );
    expect(dailyObservations).toEqual([]);
  });

  test("a first entry after today is invalid, while an observation travel put after today can still be changed", async () => {
    const departure = localClock("2026-06-10", "12:00", "Pacific/Kiritimati");
    const { account: before, storage } = await testAccount({
      clock: departure,
    });
    const { observation } = await changed(
      before.setObservationField({ date, field: "flow", value: "light" }),
    );
    const { account } = await testAccount({
      storage,
      clock: clockAt(departure.epochMilliseconds(), "Pacific/Honolulu"),
    });
    expect(account.today()).toBe("2026-06-09");
    const stores = await dumpAccountStores(storage, testAccountId);

    expect(
      await account.setObservationField({
        date: addDays(date, 1),
        field: "flow",
        value: "light",
      }),
    ).toEqual({
      kind: "invalid",
      reasons: [{ field: "date", code: "after-today" }],
    });
    expect(await dumpAccountStores(storage, testAccountId)).toEqual(stores);

    const change = await changed(
      account.setObservationField({
        date,
        expectedRevision: observation?.revision,
        field: "flow",
        value: "heavy",
      }),
    );
    expect(await recorded(account)).toEqual({ date, flow: "heavy" });
    await commitForTest(account.undoObservationChange(change.undo));
    expect(await recorded(account)).toEqual({ date, flow: "light" });
  });

  test("A2.3 no observation command changes a recorded period, spotting before a start included", async () => {
    const { account } = await testAccount();
    await commitForTest(
      account.recordPeriodStart({
        start: addDays(date, 1),
        end: addDays(date, 2),
      }),
    );
    const before = await account.readPeriods();
    const spotting: Change = {
      date,
      clear: false,
      choice: { field: "spotting", value: "spotting-noticed" },
    };

    await fc.assert(
      fc.property(sequences, async (sequence) => {
        for (const change of [spotting, ...sequence]) {
          const { undo } = await apply(account, change);
          expect(await account.readPeriods()).toEqual(before);
          await commitForTest(account.undoObservationChange(undo));
          expect(await account.readPeriods()).toEqual(before);
          await apply(account, change);
        }
        expect(await account.readPeriods()).toEqual(before);
      }),
      { numRuns: 30 },
    );
  });

  test("a write expecting an older revision conflicts and keeps the newer choice, also after a delete and a new record", async () => {
    const { account } = await testAccount();
    const set = (value: "light" | "medium" | "heavy", revision?: number) =>
      account.setObservationField({
        date,
        expectedRevision: revision,
        field: "flow",
        value,
      });
    const first = (await changed(set("light"))).observation?.revision;
    const second = (await changed(set("medium", first))).observation?.revision;

    expect(await set("heavy", first)).toEqual(staleRevision);
    expect(await set("heavy")).toEqual(staleRevision);
    expect(
      await account.clearObservationField({
        date,
        expectedRevision: first,
        field: "flow",
      }),
    ).toEqual(staleRevision);
    expect(await recorded(account)).toEqual({ date, flow: "medium" });

    await commitForTest(
      account.clearObservationField({
        date,
        expectedRevision: second,
        field: "flow",
      }),
    );
    expect(await set("heavy", second)).toEqual(staleRevision);
    await commitForTest(set("light"));
    expect(await set("heavy", first)).toEqual(staleRevision);
    expect(await recorded(account)).toEqual({ date, flow: "light" });
  });

  test.each(["revision", "notes"])(
    "a field named %s is invalid, changing nothing",
    async (name) => {
      const { account, storage } = await testAccount();
      const before = await dumpAccountStores(storage, testAccountId);

      expect(
        await account.setObservationField({
          date,
          field: name as "flow",
          value: "light",
        }),
      ).toEqual({
        kind: "invalid",
        reasons: [{ field: name, code: "unknown-field" }],
      });
      expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);
    },
  );
});

describe("undo", () => {
  test("A4.2 restores the day as it was before the last change, whether that change created, edited or deleted it", async () => {
    const { account, storage } = await testAccount();
    const stores = await holdAccountStores(storage, testAccountId);
    onTestFinished(stores.close);
    const untouched = await stores.dump();
    await fc.assert(
      fc.property(sequences, async (sequence) => {
        await stores.restore(untouched);
        for (const change of sequence) {
          const before = await recorded(account, change.date);
          const existed = (await stored(account, change.date)) !== undefined;
          const { undo } = await apply(account, change);
          await commitForTest(account.undoObservationChange(undo));
          expect(await recorded(account, change.date)).toEqual(before);
          expect((await stored(account, change.date)) !== undefined).toBe(
            existed,
          );
          await apply(account, change);
        }
      }),
      { numRuns: 40 },
    );
  });

  const set = async (account: AccountSession, value: "light" | "heavy") =>
    changed(
      account.setObservationField({
        date,
        expectedRevision: (await stored(account))?.revision,
        field: "flow",
        value,
      }),
    );
  const clear = async (
    account: AccountSession,
    field: ObservationField = "flow",
  ) =>
    changed(
      account.clearObservationField({
        date,
        expectedRevision: (await stored(account))?.revision,
        field,
      }),
    );

  test.each<
    [
      string,
      (account: AccountSession) => Promise<ObservationChange>,
      (account: AccountSession) => Promise<unknown>,
    ]
  >([
    ["a later choice", (a) => set(a, "light"), (a) => set(a, "heavy")],
    [
      "a delete and the same choice again",
      (a) => set(a, "light"),
      async (a) => {
        await clear(a);
        await set(a, "light");
      },
    ],
    [
      "a new record and another delete",
      async (a) => {
        await set(a, "light");
        return clear(a);
      },
      async (a) => {
        await set(a, "heavy");
        await clear(a);
      },
    ],
    [
      "a period recorded",
      (a) => set(a, "light"),
      (a) => commitForTest(a.recordPeriodStart({ start: date })),
    ],
    [
      "a later choice and its undo",
      (a) => set(a, "light"),
      async (a) => {
        const { undo } = await set(a, "heavy");
        await commitForTest(a.undoObservationChange(undo));
      },
    ],
  ])(
    "A4.2 after %s conflicts, changing nothing",
    async (_name, change, between) => {
      const { account, storage } = await testAccount();
      const { undo } = await change(account);
      await between(account);
      const before = await dumpAccountStores(storage, testAccountId);

      expect(await account.undoObservationChange(undo)).toEqual(staleRevision);
      expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);
    },
  );
});
