import { describe, expect, onTestFinished, test } from "vitest";
import type {
  AccountSession,
  LoggedDays,
  PeriodHistory,
  QueryResult,
  RecordedSymptoms,
} from "./index";
import { openLocalStore } from "./index";
import { projections } from "./projections";
import {
  dumpAccountStores,
  testAccountId,
} from "./test-support/account-stores";
import {
  commitForTest,
  freshStorage,
  openTestAccount,
  sequentialIds,
  setSignedOutFenceForTest,
} from "./test-support/fake-indexeddb";
import { day, localClock } from "@bloom/domain/test-support/calendar-dates";

interface Emissions<T> {
  readonly listener: (value: T) => void;
  readonly values: T[];
  readonly next: () => Promise<T>;
}

type Emitted<Listener extends (value: never) => void> = Parameters<Listener>[0];

function emissions<T>(): Emissions<T> {
  const values: T[] = [];
  const waiting: ((value: T) => void)[] = [];
  let consumed = 0;
  return {
    values,
    listener(value) {
      values.push(value);
      waiting.shift()?.(value);
    },
    next() {
      const index = consumed;
      consumed += 1;
      const ready = values[index];
      if (ready !== undefined) {
        return Promise.resolve(ready);
      }
      return new Promise((resolve) => waiting.push(resolve));
    },
  };
}

function starts(result: QueryResult<PeriodHistory>): readonly string[] {
  if (result.kind !== "read") {
    throw new Error(`projection did not read: ${result.kind}`);
  }
  return result.value.periods.map((period) => period.start);
}

describe("period history projection", () => {
  test("emits the new history after each committed command and nothing for invalid or conflict", async () => {
    const { account, close } = await openTestAccount();
    onTestFinished(close);
    const seen = emissions<QueryResult<PeriodHistory>>();
    account.observePeriods(seen.listener);

    expect(await seen.next()).toEqual({
      kind: "read",
      value: {
        accountId: "account-test-1",
        dataRevision: 0,
        periods: [],
        gaps: [],
      },
    });

    const first = await account.recordPeriodStart({ start: "2026-06-01" });
    expect(first.kind).toBe("committed");
    expect(await seen.next()).toMatchObject({
      kind: "read",
      value: { dataRevision: 1, periods: [{ start: "2026-06-01" }] },
    });

    expect(
      (
        await account.setPeriodEnd({
          id: "period-1",
          expectedRevision: 1,
          end: "2026-05-30",
        })
      ).kind,
    ).toBe("invalid");
    expect(
      (await account.recordPeriodStart({ start: "2026-06-01" })).kind,
    ).toBe("conflict");
    expect(
      (await account.deletePeriod({ id: "period-1", expectedRevision: 9 }))
        .kind,
    ).toBe("conflict");

    expect(
      (
        await account.setPeriodEnd({
          id: "period-1",
          expectedRevision: 1,
          end: "2026-06-05",
        })
      ).kind,
    ).toBe("committed");
    expect(await seen.next()).toMatchObject({
      kind: "read",
      value: {
        dataRevision: 2,
        periods: [{ start: "2026-06-01", end: "2026-06-05" }],
      },
    });
    expect(seen.values).toHaveLength(3);
  });

  test("returns only the periods whose start falls in the requested range", async () => {
    const { account, close } = await openTestAccount();
    onTestFinished(close);
    for (const start of ["2026-03-01", "2026-04-01", "2026-05-01"]) {
      await commitForTest(account.recordPeriodStart({ start }));
    }
    const seen = emissions<QueryResult<PeriodHistory>>();
    account.observePeriods(seen.listener, {
      from: day("2026-03-15"),
      to: day("2026-05-01"),
    });

    expect(starts(await seen.next())).toEqual(["2026-04-01", "2026-05-01"]);
  });

  test("emits every gap with its anchors, whatever the range, when one is marked, re-anchored or removed", async () => {
    const { account, close } = await openTestAccount();
    onTestFinished(close);
    for (const start of ["2026-03-01", "2026-04-01", "2026-05-01"]) {
      await commitForTest(account.recordPeriodStart({ start }));
    }
    const seen = emissions<QueryResult<PeriodHistory>>();
    account.observePeriods(seen.listener, { from: day("2026-05-01") });
    const nextGaps = async () => {
      const result = await seen.next();
      return result.kind === "read" ? result.value.gaps : result;
    };
    expect(await nextGaps()).toEqual([]);

    const marked = await account.markHistoryGap({
      anchor: { kind: "between", earlier: "period-1", later: "period-2" },
    });
    expect(marked.kind).toBe("committed");
    expect(await nextGaps()).toEqual([
      {
        id: expect.any(String) as string,
        anchor: { kind: "between", earlier: "period-1", later: "period-2" },
      },
    ]);

    await commitForTest(
      account.deletePeriod({ id: "period-2", expectedRevision: 1 }),
    );
    const moved = await nextGaps();
    expect(moved).toEqual([
      {
        id: expect.any(String) as string,
        anchor: { kind: "between", earlier: "period-1", later: "period-3" },
      },
    ]);

    await commitForTest(
      account.removeHistoryGap({
        id: Array.isArray(moved)
          ? ((moved as { id: string }[])[0]?.id ?? "")
          : "",
      }),
    );
    expect(await nextGaps()).toEqual([]);
  });

  test("an unsubscribed listener receives no later history", async () => {
    const { account, close } = await openTestAccount();
    onTestFinished(close);
    const stopped = emissions<QueryResult<PeriodHistory>>();
    const live = emissions<QueryResult<PeriodHistory>>();
    const stop = account.observePeriods(stopped.listener);
    account.observePeriods(live.listener);
    await stopped.next();
    await live.next();

    stop();
    await commitForTest(account.recordPeriodStart({ start: "2026-06-01" }));

    expect(starts(await live.next())).toEqual(["2026-06-01"]);
    expect(stopped.values).toHaveLength(1);
  });

  test("a query that throws an unrecognized error emits storage-failed with code unexpected", async () => {
    const storage = freshStorage();
    const { account, close } = await openTestAccount({
      storage: {
        ...storage,
        IDBKeyRange: Object.assign(Object.create(storage.IDBKeyRange), {
          bound() {
            throw new TypeError("injected");
          },
        }) as typeof IDBKeyRange,
      },
    });
    onTestFinished(close);
    const seen = emissions<QueryResult<PeriodHistory>>();

    account.observePeriods(seen.listener);

    expect(await seen.next()).toEqual({
      kind: "storage-failed",
      code: "unexpected",
    });
  });
});

describe("recorded symptoms projection", () => {
  const clock = localClock("2026-12-22", "12:00", "UTC");
  const cramps = { "cramps-pain": "mild" } as const;

  test("returns every date of each recorded symptom, across years, and no other day", async () => {
    const { account, close } = await openTestAccount({ clock });
    onTestFinished(close);
    for (const change of [
      { date: "2026-12-09", field: "symptoms", value: cramps },
      { date: "2019-02-28", field: "symptoms", value: cramps },
      {
        date: "2025-11-18",
        field: "symptoms",
        value: { ...cramps, headache: "unspecified" },
      },
      { date: "2026-12-10", field: "mood", value: ["calm"] },
    ] as const)
      await commitForTest(account.setObservationField(change));
    const seen = emissions<QueryResult<RecordedSymptoms>>();
    account.observeSymptoms(seen.listener);

    expect(await seen.next()).toEqual({
      kind: "read",
      value: {
        accountId: "account-test-1",
        dataRevision: 4,
        symptoms: [
          {
            symptom: "cramps-pain",
            dates: ["2019-02-28", "2025-11-18", "2026-12-09"],
            count: 3,
          },
          { symptom: "headache", dates: ["2025-11-18"], count: 1 },
        ],
      },
    });
  });

  test("saving and clearing a symptom updates the open read", async () => {
    const { account, close } = await openTestAccount({ clock });
    onTestFinished(close);
    const seen = emissions<QueryResult<RecordedSymptoms>>();
    account.observeSymptoms(seen.listener);
    expect(await seen.next()).toMatchObject({ value: { symptoms: [] } });

    const symptoms = { date: "2025-12-10", field: "symptoms" } as const;
    await commitForTest(
      account.setObservationField({ ...symptoms, value: cramps }),
    );
    expect(await seen.next()).toMatchObject({
      value: {
        symptoms: [{ symptom: "cramps-pain", dates: ["2025-12-10"], count: 1 }],
      },
    });

    await commitForTest(
      account.clearObservationField({ ...symptoms, expectedRevision: 1 }),
    );
    expect(await seen.next()).toMatchObject({ value: { symptoms: [] } });
  });
});

describe("logged days projection", () => {
  const december = { from: day("2026-12-01"), to: day("2026-12-31") };
  const clock = localClock("2026-12-22", "12:00", "UTC");

  test("returns only the markers of each logged day in the range", async () => {
    const { account, close } = await openTestAccount({ clock });
    onTestFinished(close);
    for (const change of [
      { date: "2026-11-30", field: "flow", value: "light" },
      { date: "2026-12-01", field: "spotting", value: "spotting-noticed" },
      { date: "2026-12-02", field: "spotting", value: "no-spotting-noticed" },
      { date: "2026-12-03", field: "flow", value: "no-flow" },
      { date: "2026-12-04", field: "symptoms", value: { headache: "severe" } },
      { date: "2026-12-05", field: "mood", value: ["calm"] },
      { date: "2026-12-06", field: "energy", value: "low" },
      { date: "2026-12-07", field: "discharge", value: ["not-sure"] },
    ] as const)
      await commitForTest(account.setObservationField(change));
    await commitForTest(
      account.setObservationField({
        date: "2026-12-01",
        expectedRevision: 2,
        field: "mood",
        value: ["sad"],
      }),
    );
    const seen = emissions<QueryResult<LoggedDays>>();
    account.observeLoggedDays(seen.listener, december);

    const other = {
      hasSpotting: false,
      hasSpottingAnswer: false,
      hasOther: true,
    };
    expect(await seen.next()).toEqual({
      kind: "read",
      value: {
        accountId: "account-test-1",
        dataRevision: 9,
        days: [
          {
            date: "2026-12-01",
            hasSpotting: true,
            hasSpottingAnswer: true,
            hasOther: true,
          },
          { date: "2026-12-02", ...other, hasSpottingAnswer: true },
          { date: "2026-12-03", ...other },
          { date: "2026-12-04", ...other },
          { date: "2026-12-05", ...other },
          { date: "2026-12-06", ...other },
          { date: "2026-12-07", ...other },
        ],
      },
    });
  });

  test("a day logged and cleared in another tab updates the open range", async () => {
    const { account, storage, close } = await openTestAccount({ clock });
    onTestFinished(close);
    const otherTab = await openTestAccount({ clock, storage });
    onTestFinished(otherTab.close);
    const seen = emissions<QueryResult<LoggedDays>>();
    account.observeLoggedDays(seen.listener, december);
    expect(await seen.next()).toMatchObject({ value: { days: [] } });

    const spotting = { date: "2026-12-10", field: "spotting" } as const;
    await commitForTest(
      otherTab.account.setObservationField({
        ...spotting,
        value: "spotting-noticed",
      }),
    );
    expect(await seen.next()).toMatchObject({
      value: {
        days: [{ date: "2026-12-10", hasSpotting: true, hasOther: false }],
      },
    });

    await commitForTest(
      otherTab.account.clearObservationField({
        ...spotting,
        expectedRevision: 1,
      }),
    );
    expect(await seen.next()).toMatchObject({ value: { days: [] } });
  });
});

describe("sexual-activity projections", () => {
  const date = day("2026-06-10");
  const june = { from: day("2026-06-01"), to: day("2026-06-30") };

  function observeSection(account: AccountSession) {
    const visibility =
      emissions<
        Emitted<
          Parameters<AccountSession["observeSexualActivityVisibility"]>[0]
        >
      >();
    const days =
      emissions<
        Emitted<Parameters<AccountSession["observeEncounterDays"]>[0]>
      >();
    const encounters =
      emissions<Emitted<Parameters<AccountSession["observeEncounters"]>[1]>>();
    account.observeSexualActivityVisibility(visibility.listener);
    account.observeEncounterDays(days.listener, june);
    account.observeEncounters(date, encounters.listener);
    return async () => {
      const [setting, marked, listed] = await Promise.all([
        visibility.next(),
        days.next(),
        encounters.next(),
      ]);
      if (
        setting.kind !== "read" ||
        marked.kind !== "read" ||
        listed.kind !== "read"
      )
        throw new Error("a sexual-activity projection did not read");
      expect(listed.value.enabled).toBe(setting.value.enabled);
      return {
        enabled: setting.value.enabled,
        dates: marked.value.dates,
        encounters: listed.value.encounters,
      };
    };
  }

  const hidden = { enabled: false, dates: [], encounters: [] };

  test("with no saved setting the section is on and shows saved encounters, and a saved off stays off for that account after a reopen", async () => {
    const first = await openTestAccount();
    await commitForTest(first.account.addEncounter({ date }));
    expect(await observeSection(first.account)()).toMatchObject({
      enabled: true,
      dates: [date],
      encounters: [{ date }],
    });
    await commitForTest(
      first.account.setSexualActivityVisibility({ enabled: false }),
    );
    first.close();

    const { storage } = first;
    const reopened = await openTestAccount({ storage });
    expect(await observeSection(reopened.account)()).toEqual(hidden);
    reopened.close();

    const other = await openTestAccount({
      storage,
      accountId: "account-test-2",
    });
    onTestFinished(other.close);
    expect(await observeSection(other.account)()).toEqual({
      ...hidden,
      enabled: true,
    });
  });

  test("A3.4 disabling in another tab hides encounters and their days, and enabling shows the same records", async () => {
    const { account, storage, close } = await openTestAccount();
    onTestFinished(close);
    const otherTab = await openTestAccount({ storage });
    onTestFinished(otherTab.close);
    await commitForTest(account.setSexualActivityVisibility({ enabled: true }));
    for (const on of ["2026-05-31", date, date, "2026-06-30", "2026-07-01"])
      await commitForTest(account.addEncounter({ date: on }));
    const stored = await dumpAccountStores(storage, testAccountId);
    const next = observeSection(account);
    const shown = {
      enabled: true,
      dates: [date, "2026-06-30"],
      encounters: [
        { id: "period-2", revision: 1, addedRevision: 3, date },
        { id: "period-3", revision: 1, addedRevision: 4, date },
      ],
    };
    expect(await next()).toEqual(shown);

    await commitForTest(
      otherTab.account.setSexualActivityVisibility({ enabled: false }),
    );
    expect(await next()).toEqual(hidden);
    expect(
      (await dumpAccountStores(storage, testAccountId)).encounters,
    ).toEqual(stored.encounters);

    await commitForTest(
      otherTab.account.setSexualActivityVisibility({ enabled: true }),
    );
    expect(await next()).toEqual(shown);
  });

  test("a day lists its encounters in the order they were added, also after an edit", async () => {
    const ids = ["c", "b", "a"];
    const { account, close } = await openTestAccount({
      newId: () => ids.shift() ?? "unexpected",
    });
    onTestFinished(close);
    await commitForTest(account.setSexualActivityVisibility({ enabled: true }));
    for (const ownOrgasm of ["yes", "no", "unsure"] as const)
      await commitForTest(account.addEncounter({ date, ownOrgasm }));
    const next = observeSection(account);
    expect((await next()).encounters.map(({ id }) => id)).toEqual([
      "c",
      "b",
      "a",
    ]);

    await commitForTest(
      account.editEncounter({ id: "c", expectedRevision: 1, details: {} }),
    );
    const { encounters } = await next();
    expect(encounters.map(({ id }) => id)).toEqual(["c", "b", "a"]);
    expect(encounters[0]).toMatchObject({ revision: 2 });
  });

  test("an encounter added and deleted in another tab updates its day", async () => {
    const { account, storage, close } = await openTestAccount();
    onTestFinished(close);
    const otherTab = await openTestAccount({ storage });
    onTestFinished(otherTab.close);
    await commitForTest(account.setSexualActivityVisibility({ enabled: true }));
    const days =
      emissions<
        Emitted<Parameters<AccountSession["observeEncounterDays"]>[0]>
      >();
    account.observeEncounterDays(days.listener, june);
    expect(await days.next()).toMatchObject({ value: { dates: [] } });

    await commitForTest(otherTab.account.addEncounter({ date }));
    expect(await days.next()).toMatchObject({ value: { dates: [date] } });

    await commitForTest(
      otherTab.account.deleteEncounter({ id: "period-1", expectedRevision: 1 }),
    );
    expect(await days.next()).toMatchObject({ value: { dates: [] } });
  });
});

describe("account switch", () => {
  test("disposes account A's subscriptions before B emits, and B emits only B's records", async () => {
    const storage = freshStorage();
    const store = openLocalStore({
      storage,
      clock: localClock("2026-06-15", "12:00", "UTC"),
      newId: sequentialIds(),
    });
    onTestFinished(store.close);
    const openedA = await store.openAccount("account-a");
    if (openedA.kind !== "opened") {
      throw new Error(openedA.kind);
    }
    const a = openedA.account;
    onTestFinished(a.close);
    await commitForTest(a.recordPeriodStart({ start: "2026-05-01" }));

    const log: string[] = [];
    const seenA = emissions<QueryResult<PeriodHistory>>();
    a.observePeriods((result) => {
      log.push("A");
      seenA.listener(result);
    });
    expect(starts(await seenA.next())).toEqual(["2026-05-01"]);

    const openedB = await store.openAccount("account-b");
    if (openedB.kind !== "opened") {
      throw new Error(openedB.kind);
    }
    const b = openedB.account;
    onTestFinished(b.close);
    const seenB = emissions<QueryResult<PeriodHistory>>();
    b.observePeriods((result) => {
      log.push("B");
      seenB.listener(result);
    });

    expect(await seenB.next()).toEqual({
      kind: "read",
      value: { accountId: "account-b", dataRevision: 0, periods: [], gaps: [] },
    });

    const writerA = openLocalStore({ storage, newId: sequentialIds("a") });
    onTestFinished(writerA.close);
    const reopenedA = await writerA.openAccount("account-a");
    if (reopenedA.kind !== "opened") {
      throw new Error(reopenedA.kind);
    }
    onTestFinished(reopenedA.account.close);
    expect(
      (await reopenedA.account.recordPeriodStart({ start: "2026-06-01" })).kind,
    ).toBe("committed");
    await commitForTest(b.recordPeriodStart({ start: "2026-06-10" }));

    expect(await seenB.next()).toMatchObject({
      kind: "read",
      value: {
        accountId: "account-b",
        periods: [{ start: "2026-06-10" }],
      },
    });
    expect(log).toEqual(["A", "B", "B"]);
  });

  test("a fenced switch keeps account A's subscriptions", async () => {
    const { account, storage, store, close } = await openTestAccount();
    onTestFinished(close);
    const seen = emissions<QueryResult<PeriodHistory>>();
    account.observePeriods(seen.listener);
    await seen.next();
    await setSignedOutFenceForTest(storage, "account-fenced");

    expect(await store.openAccount("account-fenced")).toEqual({
      kind: "fenced",
    });
    await commitForTest(account.recordPeriodStart({ start: "2026-06-01" }));

    expect(starts(await seen.next())).toEqual(["2026-06-01"]);
  });
});

describe("disposed projections", () => {
  test("a subscription after dispose emits fenced once and never runs its query", async () => {
    const live = projections();
    live.dispose();
    let queried = 0;
    const seen = emissions<QueryResult<PeriodHistory>>();

    live.observe(() => {
      queried += 1;
      return Promise.resolve({
        kind: "read" as const,
        value: {
          accountId: "account-a",
          dataRevision: 0,
          periods: [],
          gaps: [],
        },
      });
    }, seen.listener);

    expect(await seen.next()).toEqual({ kind: "fenced" });
    expect(queried).toBe(0);
  });

  test("a switched-away session's new subscription emits fenced", async () => {
    const { account, store, close } = await openTestAccount();
    onTestFinished(close);
    const opened = await store.openAccount("account-other");
    if (opened.kind !== "opened") {
      throw new Error(opened.kind);
    }
    onTestFinished(opened.account.close);
    const seen = emissions<QueryResult<PeriodHistory>>();

    account.observePeriods(seen.listener);

    expect(await seen.next()).toEqual({ kind: "fenced" });
  });
});
