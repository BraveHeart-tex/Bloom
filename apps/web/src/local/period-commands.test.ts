import * as fc from "fast-check";
import { describe, expect, onTestFinished, test } from "vitest";
import { addDays } from "@bloom/domain";
import {
  clockAt,
  day,
  existsLocally,
  localClock,
  localDays,
  polyfillTemporal,
  startOfDayClock,
  timeZones,
  withAmbientTimeZone,
} from "@bloom/domain/test-support/calendar-dates";
import type { StoredPeriod } from "./databases";
import type { AccountSession, CommandResult } from "./index";
import {
  dumpAccountStores,
  testAccountId,
} from "./test-support/account-stores";
import {
  commitForTest,
  freshStorage,
  holdAccountStores,
  openTestAccount,
  sequentialIds,
} from "./test-support/fake-indexeddb";
import type { TestAccount } from "./test-support/fake-indexeddb";

async function testAccount(
  options: Parameters<typeof openTestAccount>[0] = {},
): Promise<TestAccount> {
  const opened = await openTestAccount(options);
  onTestFinished(opened.close);
  return opened;
}

function nextDay(date: string): string {
  return polyfillTemporal.PlainDate.from(date).add({ days: 1 }).toString();
}

describe("period commands", () => {
  test("each command commits with the next data revision and marks reminders dirty in the same write", async () => {
    const { account } = await testAccount({
      clock: localClock("2026-06-15", "12:00", "UTC"),
    });
    expect(await account.readStatus()).toEqual({
      kind: "read",
      value: { dataRevision: 0, reminderDirty: false },
    });

    expect(await account.recordPeriodStart()).toEqual({
      kind: "committed",
      dataRevision: 1,
      value: { id: "period-1", revision: 1, start: "2026-06-15" },
    });
    expect(await account.readStatus()).toEqual({
      kind: "read",
      value: { dataRevision: 1, reminderDirty: true },
    });
    expect(
      await account.setPeriodEnd({
        id: "period-1",
        expectedRevision: 1,
        end: "2026-06-15",
      }),
    ).toEqual({
      kind: "committed",
      dataRevision: 2,
      value: {
        id: "period-1",
        revision: 2,
        start: "2026-06-15",
        end: "2026-06-15",
      },
    });
    expect(
      await account.clearPeriodEnd({ id: "period-1", expectedRevision: 2 }),
    ).toEqual({
      kind: "committed",
      dataRevision: 3,
      value: { id: "period-1", revision: 3, start: "2026-06-15" },
    });
    expect(
      await account.correctPeriodDates({
        id: "period-1",
        expectedRevision: 3,
        start: "2026-06-10",
        end: "2026-06-13",
      }),
    ).toEqual({
      kind: "committed",
      dataRevision: 4,
      value: {
        id: "period-1",
        revision: 4,
        start: "2026-06-10",
        end: "2026-06-13",
      },
    });
    expect(await account.readPeriods()).toEqual({
      kind: "read",
      value: [
        { id: "period-1", revision: 4, start: "2026-06-10", end: "2026-06-13" },
      ],
    });
    expect(
      await account.deletePeriod({ id: "period-1", expectedRevision: 4 }),
    ).toEqual({
      kind: "committed",
      dataRevision: 5,
      value: { id: "period-1" },
    });
    expect(await account.readPeriods()).toEqual({ kind: "read", value: [] });
    expect(await account.readStatus()).toEqual({
      kind: "read",
      value: { dataRevision: 5, reminderDirty: true },
    });
  });

  test("A2.2 end before start is invalid with field reasons and an overlap conflicts naming the other period, changing nothing", async () => {
    const { account, storage } = await testAccount();
    await commitForTest(account.recordPeriodStart({ start: "2026-06-01" }));
    await commitForTest(
      account.setPeriodEnd({
        id: "period-1",
        expectedRevision: 1,
        end: "2026-06-05",
      }),
    );
    await commitForTest(account.recordPeriodStart({ start: "2026-06-20" }));
    const before = await dumpAccountStores(storage, testAccountId);
    const first = {
      id: "period-1",
      revision: 2,
      start: "2026-06-01",
      end: "2026-06-05",
    };

    expect(
      await account.setPeriodEnd({
        id: "period-2",
        expectedRevision: 1,
        end: "2026-06-19",
      }),
    ).toEqual({
      kind: "invalid",
      reasons: [{ field: "end", code: "end-before-start" }],
    });
    expect(
      await account.correctPeriodDates({
        id: "period-2",
        expectedRevision: 1,
        start: "2026-06-20",
        end: "2026-02-30",
      }),
    ).toEqual({
      kind: "invalid",
      reasons: [{ field: "end", code: "not-a-calendar-date" }],
    });
    expect(await account.recordPeriodStart({ start: "2026-06-04" })).toEqual({
      kind: "conflict",
      reason: "overlap",
      periods: [first],
    });
    expect(
      await account.correctPeriodDates({
        id: "period-2",
        expectedRevision: 1,
        start: "2026-05-30",
        end: "2026-06-02",
      }),
    ).toEqual({ kind: "conflict", reason: "overlap", periods: [first] });
    expect(await account.recordPeriodStart({ start: "2026-06-20" })).toEqual(
      expect.objectContaining({ kind: "conflict", reason: "overlap" }),
    );
    expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);
  });

  test("a stale expected revision conflicts, and of two concurrent corrections at one revision exactly one commits", async () => {
    const { account } = await testAccount();
    await commitForTest(account.recordPeriodStart({ start: "2026-06-01" }));

    expect(
      await account.setPeriodEnd({
        id: "period-1",
        expectedRevision: 0,
        end: "2026-06-04",
      }),
    ).toEqual({ kind: "conflict", reason: "stale-revision" });
    expect(
      await account.deletePeriod({ id: "period-missing", expectedRevision: 1 }),
    ).toEqual({ kind: "conflict", reason: "stale-revision" });

    const results = await Promise.all([
      account.correctPeriodDates({
        id: "period-1",
        expectedRevision: 1,
        start: "2026-06-02",
      }),
      account.correctPeriodDates({
        id: "period-1",
        expectedRevision: 1,
        start: "2026-06-03",
      }),
    ]);
    const committed = results.filter((result) => result.kind === "committed");
    expect(committed).toHaveLength(1);
    expect(results.filter((result) => result.kind !== "committed")).toEqual([
      { kind: "conflict", reason: "stale-revision" },
    ]);
    expect(await account.readPeriods()).toEqual({
      kind: "read",
      value: committed.map((result) => result.value),
    });
    expect(await account.readStatus()).toEqual({
      kind: "read",
      value: { dataRevision: 2, reminderDirty: true },
    });
  });

  test("A1.1 records a 23:59 start on that day and a 00:00 start on the next, read back unchanged under every ambient zone", async () => {
    await fc.assert(
      fc.property(
        localDays(),
        timeZones(),
        timeZones(),
        async ({ timeZone, date }, writeZone, readZone) => {
          const following = nextDay(date);
          fc.pre(existsLocally(following, timeZone));
          const storage = freshStorage();
          const recorded: string[] = [];
          await withAmbientTimeZone(writeZone, async () => {
            for (const [clock, prefix] of [
              [localClock(date, "23:59", timeZone), "late"],
              [startOfDayClock(following, timeZone), "midnight"],
            ] as const) {
              const { account, close } = await openTestAccount({
                storage,
                clock,
                newId: sequentialIds(prefix),
              });
              const result = await account.recordPeriodStart();
              close();
              if (result.kind === "committed") {
                recorded.push(result.value.start);
              }
            }
          });
          expect(recorded).toEqual([date, following]);
          await withAmbientTimeZone(readZone, async () => {
            const { account, close } = await openTestAccount({ storage });
            const read = await account.readPeriods();
            close();
            expect(read).toEqual({
              kind: "read",
              value: [
                { id: "late-1", revision: 1, start: date },
                { id: "midnight-1", revision: 1, start: following },
              ],
            });
          });
        },
      ),
      { numRuns: 50 },
    );
  });
});

describe("recording a period with its last day", () => {
  const clock = localClock("2026-11-15", "12:00", "UTC");

  test("commits both dates in one write with one new data revision", async () => {
    const { account } = await testAccount({ clock });

    expect(
      await account.recordPeriodStart({
        start: "2026-11-06",
        end: "2026-11-10",
      }),
    ).toEqual({
      kind: "committed",
      dataRevision: 1,
      value: {
        id: "period-1",
        revision: 1,
        start: "2026-11-06",
        end: "2026-11-10",
      },
    });
    expect(await account.readPeriods()).toEqual({
      kind: "read",
      value: [
        { id: "period-1", revision: 1, start: "2026-11-06", end: "2026-11-10" },
      ],
    });
    expect(await account.readStatus()).toEqual({
      kind: "read",
      value: { dataRevision: 1, reminderDirty: true },
    });
  });

  test.each([
    [
      "a last day before the start",
      { start: "2026-11-10", end: "2026-11-09" },
      [{ field: "end", code: "end-before-start" }],
    ],
    [
      "a last day before the default start, today",
      { end: "2026-11-14" },
      [{ field: "end", code: "end-before-start" }],
    ],
    [
      "a last day 15 days after today",
      { start: "2026-11-15", end: "2026-11-30" },
      [{ field: "end", code: "too-far-ahead" }],
    ],
    [
      "a start after today with a last day 15 days after today",
      { start: "2026-11-16", end: "2026-11-30" },
      [
        { field: "start", code: "after-today" },
        { field: "end", code: "too-far-ahead" },
      ],
    ],
    [
      "a start after today with a last day before it",
      { start: "2026-11-16", end: "2026-11-10" },
      [
        { field: "start", code: "after-today" },
        { field: "end", code: "end-before-start" },
      ],
    ],
  ])(
    "A2.2 %s is invalid naming each such field, changing nothing",
    async (_name, dates, reasons) => {
      const { account, storage } = await testAccount({ clock });
      const before = await dumpAccountStores(storage, testAccountId);

      expect(await account.recordPeriodStart(dates)).toEqual({
        kind: "invalid",
        reasons,
      });
      expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);
    },
  );

  test("A2.2 a last day 14 days after today is recorded", async () => {
    const { account } = await testAccount({ clock });

    expect(
      await account.recordPeriodStart({
        start: "2026-11-15",
        end: "2026-11-29",
      }),
    ).toMatchObject({
      kind: "committed",
      value: { start: "2026-11-15", end: "2026-11-29" },
    });
  });

  test("A2.2 dates that overlap recorded periods conflict naming each of them, changing nothing", async () => {
    const { account, storage } = await testAccount({ clock });
    const recorded = [
      { start: "2026-10-01", end: "2026-10-05" },
      { start: "2026-11-03", end: "2026-11-06" },
      { start: "2026-11-10" },
    ];
    for (const dates of recorded) {
      await commitForTest(account.recordPeriodStart(dates));
    }
    const before = await dumpAccountStores(storage, testAccountId);

    expect(
      await account.recordPeriodStart({
        start: "2026-11-06",
        end: "2026-11-10",
      }),
    ).toEqual({
      kind: "conflict",
      reason: "overlap",
      periods: [
        { id: "period-2", revision: 1, start: "2026-11-03", end: "2026-11-06" },
        { id: "period-3", revision: 1, start: "2026-11-10" },
      ],
    });
    expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);
  });
});

describe("dates after today", () => {
  const afterToday = {
    kind: "invalid",
    reasons: [{ field: "start", code: "after-today" }],
  };
  const tooFarAhead = {
    kind: "invalid",
    reasons: [{ field: "end", code: "too-far-ahead" }],
  };

  test("A2.2 a changed last day is accepted up to 14 days after today", async () => {
    const { account } = await testAccount({
      clock: localClock("2026-06-15", "12:00", "UTC"),
    });
    await commitForTest(account.recordPeriodStart({ start: "2026-06-14" }));

    expect(
      await account.setPeriodEnd({
        id: "period-1",
        expectedRevision: 1,
        end: "2026-06-29",
      }),
    ).toMatchObject({ kind: "committed", value: { end: "2026-06-29" } });
    expect(
      await account.correctPeriodDates({
        id: "period-1",
        expectedRevision: 2,
        start: "2026-06-15",
        end: "2026-06-28",
      }),
    ).toMatchObject({ kind: "committed", value: { end: "2026-06-28" } });
  });

  test("A2.2 a new or changed start after today or last day over 14 days after it is invalid naming each such field, changing nothing", async () => {
    const { account, storage } = await testAccount({
      clock: localClock("2026-06-15", "12:00", "UTC"),
    });
    await commitForTest(account.recordPeriodStart({ start: "2026-06-14" }));
    const before = await dumpAccountStores(storage, testAccountId);
    const edit = { id: "period-1", expectedRevision: 1 };

    expect(await account.recordPeriodStart({ start: "2026-06-16" })).toEqual(
      afterToday,
    );
    expect(await account.setPeriodEnd({ ...edit, end: "2026-06-30" })).toEqual(
      tooFarAhead,
    );
    expect(
      await account.correctPeriodDates({ ...edit, start: "2026-06-16" }),
    ).toEqual(afterToday);
    expect(
      await account.correctPeriodDates({
        ...edit,
        start: "2026-06-14",
        end: "2026-06-30",
      }),
    ).toEqual(tooFarAhead);
    expect(
      await account.correctPeriodDates({
        ...edit,
        start: "2026-06-16",
        end: "2026-06-17",
      }),
    ).toEqual(afterToday);
    expect(
      await account.correctPeriodDates({
        ...edit,
        start: "2026-06-16",
        end: "2026-06-15",
      }),
    ).toEqual({
      kind: "invalid",
      reasons: [
        { field: "start", code: "after-today" },
        { field: "end", code: "end-before-start" },
      ],
    });
    expect(await dumpAccountStores(storage, testAccountId)).toEqual(before);
  });

  test.each<
    [
      string,
      (account: AccountSession) => Promise<CommandResult<StoredPeriod>>,
      { readonly start: string; readonly end?: string },
    ]
  >([
    [
      "clearing the last day",
      (a) => a.clearPeriodEnd({ id: "period-1", expectedRevision: 2 }),
      { start: "2026-06-15" },
    ],
    [
      "correcting only the start",
      (a) =>
        a.correctPeriodDates({
          id: "period-1",
          expectedRevision: 2,
          start: "2026-06-13",
          end: "2026-06-15",
        }),
      { start: "2026-06-13", end: "2026-06-15" },
    ],
    [
      "correcting only the last day",
      (a) =>
        a.correctPeriodDates({
          id: "period-1",
          expectedRevision: 2,
          start: "2026-06-15",
        }),
      { start: "2026-06-15" },
    ],
  ])(
    "%s keeps a stored date that travel put after today",
    async (_name, command, value) => {
      const departure = localClock("2026-06-15", "12:00", "Pacific/Kiritimati");
      const { account: before, storage } = await testAccount({
        clock: departure,
      });
      await commitForTest(before.recordPeriodStart());
      await commitForTest(
        before.setPeriodEnd({
          id: "period-1",
          expectedRevision: 1,
          end: "2026-06-15",
        }),
      );
      const { account } = await testAccount({
        storage,
        clock: clockAt(departure.epochMilliseconds(), "Pacific/Honolulu"),
      });

      expect(await command(account)).toEqual({
        kind: "committed",
        dataRevision: 3,
        value: { id: "period-1", revision: 3, ...value },
      });
    },
  );

  test("today is accepted at 23:59 and the next date only from 00:00", async () => {
    const timeZone = "America/New_York";
    let now = localClock("2026-06-15", "23:59", timeZone);
    const { account } = await testAccount({
      clock: {
        epochMilliseconds: () => now.epochMilliseconds(),
        timeZone: () => timeZone,
      },
    });
    const recordNext = (): Promise<CommandResult<StoredPeriod>> =>
      account.recordPeriodStart({ start: "2026-06-16" });

    expect(
      await account.recordPeriodStart({ start: "2026-06-15" }),
    ).toMatchObject({ kind: "committed" });
    expect(
      await account.setPeriodEnd({
        id: "period-1",
        expectedRevision: 1,
        end: "2026-06-15",
      }),
    ).toMatchObject({ kind: "committed" });
    expect(await recordNext()).toEqual(afterToday);
    now = startOfDayClock("2026-06-16", timeZone);
    expect(await recordNext()).toMatchObject({ kind: "committed" });
  });
});

const origin = day("2026-01-01");
const dates = fc.oneof(
  { weight: 9, arbitrary: fc.nat(60).map((offset) => addDays(origin, offset)) },
  { weight: 1, arbitrary: fc.constantFrom("2026-02-30", "2026-1-01", "") },
);
const target = fc.record({ index: fc.nat(6), stale: fc.boolean() });
const steps = fc.oneof(
  fc.record({ op: fc.constant("record"), start: dates }),
  fc.record({ op: fc.constant("end"), target, end: dates }),
  fc.record({ op: fc.constant("clear"), target }),
  fc.record({
    op: fc.constant("correct"),
    target,
    start: dates,
    end: fc.option(dates, { nil: undefined }),
  }),
  fc.record({ op: fc.constant("delete"), target }),
);
type Step = typeof steps extends fc.Arbitrary<infer S> ? S : never;

async function apply(
  account: AccountSession,
  periods: readonly StoredPeriod[],
  step: Step,
): Promise<CommandResult<unknown>> {
  if (step.op === "record") {
    return account.recordPeriodStart({ start: step.start });
  }
  const byStart = periods.toSorted((a, b) => (a.start < b.start ? -1 : 1));
  const period = byStart[step.target.index % Math.max(byStart.length, 1)];
  const edit = {
    id: period?.id ?? "period-missing",
    expectedRevision: (period?.revision ?? 1) + (step.target.stale ? 1 : 0),
  };
  switch (step.op) {
    case "end":
      return account.setPeriodEnd({ ...edit, end: step.end });
    case "clear":
      return account.clearPeriodEnd(edit);
    case "correct":
      return account.correctPeriodDates(
        step.end === undefined
          ? { ...edit, start: step.start }
          : { ...edit, start: step.start, end: step.end },
      );
    case "delete":
      return account.deletePeriod(edit);
  }
}

test("every invalid or conflicting period write leaves every store unchanged, data revision included", async () => {
  const { account, storage } = await testAccount({
    clock: localClock(addDays(origin, 45), "12:00", "UTC"),
  });
  const stores = await holdAccountStores(storage, testAccountId);
  onTestFinished(stores.close);
  const untouched = await stores.dump();
  await fc.assert(
    fc.property(
      fc.array(steps, { minLength: 1, maxLength: 12 }),
      async (sequence) => {
        await stores.restore(untouched);
        let revision = 0;
        let before = untouched;
        for (const step of sequence) {
          const result = await apply(
            account,
            before.periods as readonly StoredPeriod[],
            step,
          );
          const committed = result.kind === "committed";
          revision += committed ? 1 : 0;
          expect(["committed", "invalid", "conflict"]).toContain(result.kind);
          expect(committed ? result.dataRevision : revision).toBe(revision);
          const after = await stores.dump();
          expect(committed ? before : after).toEqual(before);
          before = after;
        }
      },
    ),
    { numRuns: 60 },
  );
});
