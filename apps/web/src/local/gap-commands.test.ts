import * as fc from "fast-check";
import { describe, expect, onTestFinished, test } from "vitest";
import { addDays } from "@bloom/domain";
import { day, localClock } from "@bloom/domain/test-support/calendar-dates";
import type { StoredGap, StoredPeriod } from "./databases";
import type { AccountSession, CommandResult } from "./index";
import {
  dumpAccountStores,
  quotaExceeded,
  testAccountId,
} from "./test-support/account-stores";
import type { StoreDump } from "./test-support/account-stores";
import {
  commitForTest,
  holdAccountStores,
  openTestAccount,
  recordPeriodForTest,
} from "./test-support/fake-indexeddb";
import type { PeriodDates, TestAccount } from "./test-support/fake-indexeddb";

type Anchor = StoredGap["anchor"];

const between = (earlier: string, later: string): Anchor => ({
  kind: "between",
  earlier,
  later,
});
const beforeEarliest = (earliest: string): Anchor => ({
  kind: "before-earliest",
  earliest,
});
const afterLatest = (latest: string): Anchor => ({
  kind: "after-latest",
  latest,
});

const january: PeriodDates = ["2026-01-10", "2026-01-14"];
const march: PeriodDates = ["2026-03-10", "2026-03-14"];
const may: PeriodDates = ["2026-05-10"];

interface GapAccount extends TestAccount {
  readonly dump: () => Promise<StoreDump>;
  readonly anchors: () => Promise<readonly Anchor[]>;
  readonly failNextSave: () => void;
}

async function accountWith(
  periods: readonly PeriodDates[],
  marked: readonly Anchor[] = [],
): Promise<GapAccount> {
  let beforeCommit = (): void => undefined;
  const opened = await openTestAccount({
    probes: {
      beforeCommit: () => {
        beforeCommit();
      },
    },
  });
  onTestFinished(opened.close);
  for (const period of periods) {
    await recordPeriodForTest(opened.account, period);
  }
  for (const anchor of marked) {
    await commitForTest(opened.account.markHistoryGap({ anchor }));
  }
  const dump = () => dumpAccountStores(opened.storage, testAccountId);
  return {
    ...opened,
    dump,
    anchors: async () =>
      ((await dump()).historyGaps as readonly StoredGap[]).map(
        ({ anchor }) => anchor,
      ),
    failNextSave: () => {
      beforeCommit = () => {
        beforeCommit = () => undefined;
        quotaExceeded();
      };
    },
  };
}

function sameAnchors(
  found: readonly Anchor[],
  expected: readonly Anchor[],
): void {
  expect(found).toHaveLength(expected.length);
  expect(found).toEqual(expect.arrayContaining([...expected]));
}

describe("marking and removing a gap", () => {
  test.each([
    beforeEarliest("period-1"),
    between("period-1", "period-2"),
    afterLatest("period-2"),
  ])("marks and removes the $kind gap without dates", async (anchor) => {
    const { account, anchors } = await accountWith([january, march]);

    const marked = await account.markHistoryGap({ anchor });

    expect(marked).toMatchObject({ kind: "committed", value: { anchor } });
    expect(await anchors()).toEqual([anchor]);
    if (marked.kind !== "committed") return;
    expect(Object.keys(marked.value).toSorted()).toEqual(["anchor", "id"]);
    expect(
      await account.removeHistoryGap({ id: marked.value.id }),
    ).toMatchObject({ kind: "committed" });
    expect(await anchors()).toEqual([]);
    expect(await account.removeHistoryGap({ id: marked.value.id })).toEqual({
      kind: "conflict",
      reason: "stale-revision",
    });
  });

  test.each([
    ["a missing earlier period", between("period-9", "period-2")],
    ["a missing latest period", afterLatest("period-9")],
    ["periods with one between them", between("period-1", "period-3")],
    ["periods in reverse order", between("period-2", "period-1")],
    ["an earliest period that is not", beforeEarliest("period-2")],
    ["a latest period that is not", afterLatest("period-2")],
  ])("refuses %s, changing nothing", async (_, anchor) => {
    const { account, dump } = await accountWith([january, march, may]);
    const before = await dump();

    expect(await account.markHistoryGap({ anchor })).toEqual({
      kind: "invalid",
      reasons: [{ field: "anchor", code: "not-consecutive-periods" }],
    });
    expect(await dump()).toEqual(before);
  });

  test("refuses a malformed anchor and a second gap on one interval, changing nothing", async () => {
    const anchor = between("period-1", "period-2");
    const { account, dump } = await accountWith([january, march], [anchor]);
    const before = await dump();

    expect(await account.markHistoryGap({ anchor })).toEqual({
      kind: "invalid",
      reasons: [{ field: "anchor", code: "already-marked" }],
    });
    expect(
      await account.markHistoryGap({ anchor: between("period-1", "") }),
    ).toEqual({
      kind: "invalid",
      reasons: [{ field: "anchor.later", code: "not-a-period-id" }],
    });
    expect(await dump()).toEqual(before);
  });
});

type SplitAnswers = Parameters<
  AccountSession["correctPeriodDates"]
>[0]["gapAnswers"];

interface SplitCase {
  readonly name: string;
  readonly periods: readonly PeriodDates[];
  readonly marked: readonly Anchor[];
  readonly change: (
    account: AccountSession,
    gapAnswers?: SplitAnswers,
  ) => Promise<CommandResult<StoredPeriod>>;
  readonly sides: object;
  readonly earlier: (savedId: string) => Anchor;
  readonly later: (savedId: string) => Anchor;
  readonly kept?: readonly Anchor[];
}

const splits: readonly SplitCase[] = [
  {
    name: "recording between two periods",
    periods: [january, march],
    marked: [between("period-1", "period-2"), afterLatest("period-2")],
    change: (account, gapAnswers) =>
      account.recordPeriodStart({
        start: "2026-02-10",
        end: "2026-02-13",
        gapAnswers,
      }),
    sides: {
      earlier: { afterDay: "2026-01-14", beforeDay: "2026-02-10" },
      later: { afterDay: "2026-02-13", beforeDay: "2026-03-10" },
    },
    earlier: (id) => between("period-1", id),
    later: (id) => between(id, "period-2"),
    kept: [afterLatest("period-2")],
  },
  {
    name: "recording before the earliest period",
    periods: [march],
    marked: [beforeEarliest("period-1")],
    change: (account, gapAnswers) =>
      account.recordPeriodStart({ start: "2026-02-10", gapAnswers }),
    sides: {
      earlier: { beforeDay: "2026-02-10" },
      later: { afterDay: "2026-02-10", beforeDay: "2026-03-10" },
    },
    earlier: beforeEarliest,
    later: (id) => between(id, "period-1"),
  },
  {
    name: "recording after the latest period",
    periods: [march],
    marked: [afterLatest("period-1")],
    change: (account, gapAnswers) =>
      account.recordPeriodStart({ start: "2026-04-10", gapAnswers }),
    sides: {
      earlier: { afterDay: "2026-03-14", beforeDay: "2026-04-10" },
      later: { afterDay: "2026-04-10" },
    },
    earlier: (id) => between("period-1", id),
    later: afterLatest,
  },
  {
    name: "correcting a period past a later one",
    periods: [january, march, may],
    marked: [between("period-1", "period-2"), between("period-2", "period-3")],
    change: (account, gapAnswers) =>
      account.correctPeriodDates({
        id: "period-1",
        expectedRevision: 2,
        start: "2026-04-10",
        gapAnswers,
      }),
    sides: {
      earlier: { afterDay: "2026-03-14", beforeDay: "2026-04-10" },
      later: { afterDay: "2026-04-10", beforeDay: "2026-05-10" },
    },
    earlier: (id) => between("period-2", id),
    later: (id) => between(id, "period-3"),
    kept: [beforeEarliest("period-2")],
  },
  {
    name: "correcting a period to before an earlier one",
    periods: [january, march, may],
    marked: [between("period-1", "period-2")],
    change: (account, gapAnswers) =>
      account.correctPeriodDates({
        id: "period-3",
        expectedRevision: 1,
        start: "2026-02-10",
        end: "2026-02-12",
        gapAnswers,
      }),
    sides: {
      earlier: { afterDay: "2026-01-14", beforeDay: "2026-02-10" },
      later: { afterDay: "2026-02-12", beforeDay: "2026-03-10" },
    },
    earlier: (id) => between("period-1", id),
    later: (id) => between(id, "period-2"),
  },
];

const answerPairs = [
  ["still-incomplete", "still-incomplete"],
  ["still-incomplete", "complete"],
  ["complete", "still-incomplete"],
  ["complete", "complete"],
] as const;

describe("a period change that splits a gap", () => {
  test.each(splits)(
    "$name asks about both sides with their dates and writes nothing",
    async ({ periods, marked, change, sides }) => {
      const { account, dump } = await accountWith(periods, marked);
      const before = await dump();

      const asked = await change(account);

      expect(asked).toEqual({
        kind: "resolution-required",
        gapId: expect.any(String) as string,
        sides,
      });
      expect(await dump()).toEqual(before);
    },
  );

  test.each(splits)(
    "$name with an answer for each side saves the period and exactly the incomplete sides",
    async ({ periods, marked, change, earlier, later, kept = [] }) => {
      for (const [first, second] of answerPairs) {
        const { account, anchors } = await accountWith(periods, marked);
        const asked = await change(account);
        if (asked.kind !== "resolution-required") throw new Error(asked.kind);

        const saved = await change(account, {
          gapId: asked.gapId,
          earlier: first,
          later: second,
        });
        expect(saved.kind).toBe("committed");
        if (saved.kind !== "committed") throw new Error(saved.kind);
        sameAnchors(await anchors(), [
          ...kept,
          ...(first === "still-incomplete" ? [earlier(saved.value.id)] : []),
          ...(second === "still-incomplete" ? [later(saved.value.id)] : []),
        ]);
      }
    },
  );

  test("a storage failure after both writes leaves the period and the gap unchanged", async () => {
    const { account, dump, failNextSave } = await accountWith(
      [january, march],
      [between("period-1", "period-2")],
    );
    const before = await dump();
    const asked = await account.recordPeriodStart({ start: "2026-02-10" });
    if (asked.kind !== "resolution-required") throw new Error(asked.kind);
    const answered = {
      start: "2026-02-10",
      gapAnswers: {
        gapId: asked.gapId,
        earlier: "still-incomplete",
        later: "complete",
      },
    } as const;
    failNextSave();

    expect(await account.recordPeriodStart(answered)).toEqual({
      kind: "storage-failed",
      code: "quota-exceeded",
    });
    expect(await dump()).toEqual(before);
    expect(await account.recordPeriodStart(answered)).toMatchObject({
      kind: "committed",
      dataRevision: 6,
    });
  });

  test("answers about a gap that another change has since split are asked again", async () => {
    const { account } = await accountWith(
      [january, may],
      [between("period-1", "period-2")],
    );
    const answersTo = async (start: string) => {
      const asked = await account.recordPeriodStart({ start });
      if (asked.kind !== "resolution-required") throw new Error(asked.kind);
      return {
        gapId: asked.gapId,
        earlier: "still-incomplete",
        later: "still-incomplete",
      } as const;
    };
    const gapAnswers = await answersTo("2026-03-10");
    await commitForTest(
      account.recordPeriodStart({ start: "2026-02-10", gapAnswers }),
    );

    expect(
      await account.recordPeriodStart({ start: "2026-03-10", gapAnswers }),
    ).toMatchObject({
      kind: "resolution-required",
      sides: { earlier: { afterDay: "2026-02-10" } },
    });
  });
});

interface OneSidedCase {
  readonly name: string;
  readonly marked: Anchor;
  readonly change: SplitCase["change"];
  readonly asked: "earlier" | "later";
  readonly dates: object;
  readonly left: (savedId: string) => Anchor;
}

const oneSided: readonly OneSidedCase[] = [
  {
    name: "recording from the day after the earlier period",
    marked: between("period-1", "period-2"),
    change: (account, gapAnswers) =>
      account.recordPeriodStart({
        start: "2026-01-15",
        end: "2026-01-18",
        gapAnswers,
      }),
    asked: "later",
    dates: { afterDay: "2026-01-18", beforeDay: "2026-03-10" },
    left: (id) => between(id, "period-2"),
  },
  {
    name: "recording up to the day before the later period",
    marked: between("period-1", "period-2"),
    change: (account, gapAnswers) =>
      account.recordPeriodStart({
        start: "2026-03-06",
        end: "2026-03-09",
        gapAnswers,
      }),
    asked: "earlier",
    dates: { afterDay: "2026-01-14", beforeDay: "2026-03-06" },
    left: (id) => between("period-1", id),
  },
  {
    name: "recording the day after a latest period whose last day is unknown",
    marked: afterLatest("period-3"),
    change: (account, gapAnswers) =>
      account.recordPeriodStart({ start: "2026-05-11", gapAnswers }),
    asked: "later",
    dates: { afterDay: "2026-05-11" },
    left: afterLatest,
  },
  {
    name: "recording the day before the earliest period",
    marked: beforeEarliest("period-1"),
    change: (account, gapAnswers) =>
      account.recordPeriodStart({ start: "2026-01-09", gapAnswers }),
    asked: "earlier",
    dates: { beforeDay: "2026-01-09" },
    left: beforeEarliest,
  },
  {
    name: "correcting to the day after the earlier period",
    marked: between("period-1", "period-2"),
    change: (account, gapAnswers) =>
      account.correctPeriodDates({
        id: "period-3",
        expectedRevision: 1,
        start: "2026-01-15",
        gapAnswers,
      }),
    asked: "later",
    dates: { afterDay: "2026-01-15", beforeDay: "2026-03-10" },
    left: (id) => between(id, "period-2"),
  },
  {
    name: "correcting to the day before the later period",
    marked: between("period-1", "period-2"),
    change: (account, gapAnswers) =>
      account.correctPeriodDates({
        id: "period-3",
        expectedRevision: 1,
        start: "2026-03-09",
        gapAnswers,
      }),
    asked: "earlier",
    dates: { afterDay: "2026-01-14", beforeDay: "2026-03-09" },
    left: (id) => between("period-1", id),
  },
];

describe("a split that leaves a side without days", () => {
  test.each(oneSided)(
    "$name asks only about the $asked side, and the other keeps no gap",
    async ({ marked, change, asked: side, dates, left }) => {
      for (const answer of ["still-incomplete", "complete"] as const) {
        const { account, dump, anchors } = await accountWith(
          [january, march, may],
          [marked],
        );
        const before = await dump();

        const asked = await change(account);

        expect(asked).toStrictEqual({
          kind: "resolution-required",
          gapId: expect.any(String) as string,
          sides: { [side]: dates },
        });
        expect(await dump()).toEqual(before);
        if (asked.kind !== "resolution-required") throw new Error(asked.kind);

        const saved = await change(account, {
          gapId: asked.gapId,
          [side]: answer,
        });
        if (saved.kind !== "committed") throw new Error(saved.kind);
        sameAnchors(
          await anchors(),
          answer === "still-incomplete" ? [left(saved.value.id)] : [],
        );
      }
    },
  );

  test("dates changed after answering ask again when the unanswered side now has days", async () => {
    const { account, dump } = await accountWith(
      [january, march],
      [between("period-1", "period-2")],
    );
    const before = await dump();
    const asked = await account.recordPeriodStart({ start: "2026-01-15" });
    if (asked.kind !== "resolution-required") throw new Error(asked.kind);

    expect(
      await account.recordPeriodStart({
        start: "2026-01-16",
        gapAnswers: { gapId: asked.gapId, later: "complete" },
      }),
    ).toMatchObject({
      kind: "resolution-required",
      sides: {
        earlier: { afterDay: "2026-01-14", beforeDay: "2026-01-16" },
        later: { afterDay: "2026-01-16", beforeDay: "2026-03-10" },
      },
    });
    expect(await dump()).toEqual(before);
  });

  const filled = { start: "2026-01-15", end: "2026-03-09" };
  test.each<{
    readonly name: string;
    readonly change: (
      account: AccountSession,
    ) => Promise<CommandResult<StoredPeriod>>;
  }>([
    {
      name: "recording",
      change: (account) => account.recordPeriodStart(filled),
    },
    {
      name: "correcting",
      change: (account) =>
        account.correctPeriodDates({
          id: "period-3",
          expectedRevision: 1,
          ...filled,
        }),
    },
  ])(
    "$name a period that fills the marked time saves without a question and removes the gap",
    async ({ change }) => {
      const { account, anchors } = await accountWith(
        [january, march, may],
        [between("period-1", "period-2")],
      );

      expect(await change(account)).toMatchObject({ kind: "committed" });
      expect(await anchors()).toEqual([]);
    },
  );
});

describe("a period change that splits no gap", () => {
  const all = [january, march, may];
  test.each<{
    readonly name: string;
    readonly periods: readonly PeriodDates[];
    readonly removed: string;
    readonly marked: readonly Anchor[];
    readonly left: readonly Anchor[];
  }>([
    {
      name: "a middle period with a gap before it",
      periods: all,
      removed: "period-2",
      marked: [between("period-1", "period-2")],
      left: [between("period-1", "period-3")],
    },
    {
      name: "a middle period with a gap after it",
      periods: all,
      removed: "period-2",
      marked: [between("period-2", "period-3")],
      left: [between("period-1", "period-3")],
    },
    {
      name: "a middle period with a gap on both sides",
      periods: all,
      removed: "period-2",
      marked: [
        between("period-1", "period-2"),
        between("period-2", "period-3"),
      ],
      left: [between("period-1", "period-3")],
    },
    {
      name: "a middle period with no gap beside it",
      periods: all,
      removed: "period-2",
      marked: [beforeEarliest("period-1"), afterLatest("period-3")],
      left: [beforeEarliest("period-1"), afterLatest("period-3")],
    },
    {
      name: "the earliest period with a gap before it",
      periods: all,
      removed: "period-1",
      marked: [beforeEarliest("period-1")],
      left: [beforeEarliest("period-2")],
    },
    {
      name: "the earliest period with a gap after it",
      periods: all,
      removed: "period-1",
      marked: [between("period-1", "period-2")],
      left: [beforeEarliest("period-2")],
    },
    {
      name: "the latest period with a gap before it",
      periods: all,
      removed: "period-3",
      marked: [between("period-2", "period-3")],
      left: [afterLatest("period-2")],
    },
    {
      name: "the latest period with a gap after it",
      periods: all,
      removed: "period-3",
      marked: [afterLatest("period-3")],
      left: [afterLatest("period-2")],
    },
    {
      name: "the only period with a gap on both sides",
      periods: [may],
      removed: "period-1",
      marked: [beforeEarliest("period-1"), afterLatest("period-1")],
      left: [],
    },
  ])(
    "deleting $name keeps the joined stretch incomplete if either side was",
    async ({ periods, removed, marked, left }) => {
      const { account, anchors } = await accountWith(periods, marked);
      const read = await account.readPeriods();
      const period =
        read.kind === "read"
          ? read.value.find(({ id }) => id === removed)
          : undefined;

      expect(
        await account.deletePeriod({
          id: removed,
          expectedRevision: period?.revision ?? 0,
        }),
      ).toMatchObject({ kind: "committed" });
      sameAnchors(await anchors(), left);
    },
  );

  test("correcting dates without passing another period keeps its gaps", async () => {
    const marked = [
      between("period-1", "period-2"),
      between("period-2", "period-3"),
    ];
    const { account, anchors } = await accountWith(all, marked);

    expect(
      await account.correctPeriodDates({
        id: "period-2",
        expectedRevision: 2,
        start: "2026-04-01",
      }),
    ).toMatchObject({ kind: "committed" });
    sameAnchors(await anchors(), marked);
  });
});

const origin = day("2026-01-01");
const dates = fc.nat(40).map((offset) => addDays(origin, offset));
const answer = fc.constantFrom(
  "still-incomplete" as const,
  "complete" as const,
);
const pick = fc.nat(11);
const steps = fc.oneof(
  fc.record({
    op: fc.constant("record" as const),
    start: dates,
    earlier: answer,
    later: answer,
  }),
  fc.record({
    op: fc.constant("correct" as const),
    pick,
    start: dates,
    earlier: answer,
    later: answer,
  }),
  fc.record({ op: fc.constant("delete" as const), pick }),
  fc.record({ op: fc.constant("mark" as const), pick }),
);
type Step = typeof steps extends fc.Arbitrary<infer S> ? S : never;

function intervalsOf(periods: readonly StoredPeriod[]): readonly Anchor[] {
  const ids = periods
    .toSorted((a, b) => (a.start < b.start ? -1 : 1))
    .map(({ id }) => id);
  return Array.from({ length: ids.length === 0 ? 0 : ids.length + 1 }).map(
    (_, index) => {
      const earlier = ids[index - 1];
      const later = ids[index];
      if (earlier === undefined) return beforeEarliest(later ?? "");
      return later === undefined
        ? afterLatest(earlier)
        : between(earlier, later);
    },
  );
}

async function apply(
  account: AccountSession,
  periods: readonly StoredPeriod[],
  step: Step,
): Promise<CommandResult<unknown> | undefined> {
  if (step.op === "mark") {
    const intervals = intervalsOf(periods);
    const anchor = intervals[step.pick % Math.max(intervals.length, 1)];
    return anchor && account.markHistoryGap({ anchor });
  }
  const period =
    step.op === "record"
      ? undefined
      : periods[step.pick % Math.max(periods.length, 1)];
  if (step.op !== "record" && period === undefined) return undefined;
  const edit = {
    id: period?.id ?? "",
    expectedRevision: period?.revision ?? 0,
  };
  if (step.op === "delete") return account.deletePeriod(edit);
  const { start, earlier, later } = step;
  const change = (gapAnswers?: SplitAnswers) =>
    step.op === "record"
      ? account.recordPeriodStart({ start, gapAnswers })
      : account.correctPeriodDates({ ...edit, start, gapAnswers });
  const asked = await change();
  return asked.kind === "resolution-required"
    ? change({ gapId: asked.gapId, earlier, later })
    : asked;
}

test("arbitrary period changes never leave a gap without consecutive recorded anchors, or two on one interval", async () => {
  const { account, storage, close } = await openTestAccount({
    clock: localClock(addDays(origin, 40), "12:00", "UTC"),
  });
  onTestFinished(close);
  const stores = await holdAccountStores(storage, testAccountId);
  onTestFinished(stores.close);
  const untouched = await stores.dump();
  await fc.assert(
    fc.property(
      fc.array(steps, { minLength: 1, maxLength: 12 }),
      async (sequence) => {
        await stores.restore(untouched);
        let periods: readonly StoredPeriod[] = [];
        for (const step of sequence) {
          const result = await apply(account, periods, step);
          expect(["committed", "conflict", "invalid", undefined]).toContain(
            result?.kind,
          );
          const after = await stores.dump();
          periods = after.periods as readonly StoredPeriod[];
          const intervals = intervalsOf(periods);
          const anchors = (after.historyGaps as readonly StoredGap[]).map(
            ({ anchor }) => anchor,
          );
          for (const anchor of anchors) {
            expect(intervals).toContainEqual(anchor);
          }
          expect(new Set(anchors.map((a) => JSON.stringify(a))).size).toBe(
            anchors.length,
          );
        }
      },
    ),
    { numRuns: 60 },
  );
});
