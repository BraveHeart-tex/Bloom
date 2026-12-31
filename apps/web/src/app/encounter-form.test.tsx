import {
  currentProtectionMethodVocabularyVersion,
  protectionMethodVocabularies,
} from "@bloom/domain";
import {
  day as calendarDay,
  localClock,
} from "@bloom/domain/test-support/calendar-dates";
import { act, screen, within } from "@testing-library/react";
import { expect, onTestFinished, test, vi } from "vitest";
import type { AccountSession, DayEncounters } from "../local";
import { quotaExceeded } from "../local/test-support/account-stores";
import {
  commitForTest,
  openTestAccount,
} from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { DayDetailDrawer } from "./day-detail.tsx";

const { groups } =
  protectionMethodVocabularies[currentProtectionMethodVocabularyVersion];

async function renderDay({
  date = "2026-12-10",
  ...replaced
}: {
  readonly date?: string;
} & Partial<
  Pick<AccountSession, "addEncounter" | "deleteEncounter" | "observeEncounters">
> = {}) {
  const device = { failing: false, held: Promise.resolve() };
  const { account, close } = await openTestAccount({
    clock: localClock("2026-12-22", "12:00", "UTC"),
    probes: {
      afterValidation: () => device.held,
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
      },
    },
  });
  onTestFinished(close);
  const turn = async (enabled: boolean) => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    await commitForTest(account.setSexualActivityVisibility({ enabled }));
    const stop = account.observeEncounters(calendarDay(date), (seen) => {
      if (seen.kind === "read" && seen.value.enabled === enabled)
        resolve(undefined);
    });
    await act(() => promise);
    stop();
  };
  await turn(true);
  const day = calendarDay(date);
  const rendered = renderComponent(
    <DayDetailDrawer
      isOpen
      opening={0}
      account={{ ...account, ...replaced }}
      periods={[]}
      gaps={[]}
      day={day}
      onClose={() => undefined}
    />,
  );
  const tap = async (name: string) =>
    rendered.user.click(await screen.findByRole("button", { name }));
  const recorded = () =>
    new Promise<DayEncounters["encounters"]>((resolve) => {
      const stop = account.observeEncounters(day, (seen) => {
        if (seen.kind !== "read") throw new Error(seen.kind);
        resolve(seen.value.encounters);
        queueMicrotask(() => {
          stop();
        });
      });
    });
  const stored = async () =>
    (await recorded()).map((encounter) =>
      Object.fromEntries(
        Object.entries(encounter).filter(
          ([key]) => !["id", "revision", "addedRevision"].includes(key),
        ),
      ),
    );
  const add = async (
    ...encounters: Parameters<AccountSession["addEncounter"]>[0][]
  ) => {
    for (const encounter of encounters)
      await act(() => commitForTest(account.addEncounter(encounter)));
  };
  const changeInAnotherTab = async () => {
    const [first] = await recorded();
    if (!first) throw new Error("no encounter to change");
    await act(() =>
      commitForTest(
        account.editEncounter({
          id: first.id,
          expectedRevision: first.revision,
          details: { ownOrgasm: "unsure" },
        }),
      ),
    );
  };
  const openRow = async (position: number) =>
    rendered.user.click(
      await screen.findByRole("button", {
        name: new RegExp(`^Edit encounter ${String(position)},`),
      }),
    );
  return {
    ...rendered,
    account,
    add,
    changeInAnotherTab,
    device,
    openRow,
    stored,
    tap,
    turn,
  };
}

const detailed = {
  date: "2026-12-10",
  activityLabel: "partnered",
  ownOrgasm: "yes",
  reportedProtectionMethods: ["condom", "contraceptive-pill"],
} as const;
const solo = { date: "2026-12-10", activityLabel: "solo" } as const;

const form = () => screen.queryByRole("dialog", { name: "New encounter" });
const editForm = () => screen.queryByRole("dialog", { name: "Edit encounter" });
const question = () =>
  screen.queryByRole("dialog", { name: "Delete this encounter?" });
const formStatus = () =>
  within(screen.getByRole("dialog", { name: /encounter$/ })).getByRole("status")
    .textContent;
const card = () => screen.queryByRole("region", { name: "Sexual activity" });
const rows = () =>
  within(screen.getByRole("region", { name: "Sexual activity" }))
    .queryAllByRole("listitem")
    .map((row) =>
      [...row.querySelectorAll("button > span > span")].map(
        ({ textContent }) => textContent,
      ),
    );
const chosen = (group: string) =>
  within(screen.getByRole("group", { name: group }))
    .queryAllByRole("button", { pressed: true })
    .map(({ textContent }) => textContent);
const groupNames = () =>
  screen.getAllByRole("group").map((group) => group.getAttribute("aria-label"));

test("the card and an open form disappear once the section is off, and the card returns with its encounters", async () => {
  const { account, expectAccessible, tap, turn } = await renderDay();
  await screen.findByRole("button", { name: "Add encounter" });
  expect(
    screen
      .getAllByRole("heading", { level: 3 })
      .slice(-2)
      .map(({ textContent }) => textContent),
  ).toEqual(["Discharge", "Sexual activity"]);
  await expectAccessible();
  await act(() =>
    commitForTest(
      account.addEncounter({ date: "2026-12-10", activityLabel: "solo" }),
    ),
  );
  await tap("Add another encounter");
  await tap("Partnered");
  expect(form()).not.toBeNull();

  await turn(false);
  expect(form()).toBeNull();
  expect(card()).toBeNull();

  await turn(true);
  await screen.findByRole("button", { name: "Add another encounter" });
  expect(form()).toBeNull();
  expect(rows()).toEqual([["Solo"]]);
});

test("each encounter shows its activity, then its methods and orgasm on their own lines", async () => {
  const { account } = await renderDay();
  for (const answers of [
    {
      activityLabel: "partnered",
      ownOrgasm: "yes",
      reportedProtectionMethods: ["condom", "contraceptive-pill"],
    },
    {},
    { activityLabel: "solo", ownOrgasm: "unsure" },
    {
      reportedProtectionMethods: ["condom", "patch", "withdrawal", "other"],
    },
    { reportedProtectionMethods: ["no-method-used"] },
  ] as const)
    await act(() =>
      commitForTest(account.addEncounter({ date: "2026-12-10", ...answers })),
    );

  await screen.findByText("No method used");
  expect(rows()).toEqual([
    ["Partnered", "Condom, Contraceptive pill", "Orgasm: Yes"],
    ["Encounter"],
    ["Solo", "Orgasm: Unsure"],
    ["Encounter", "Condom, Patch and 2 more"],
    ["Encounter", "No method used"],
  ]);
});

test("dismissing a new encounter saves nothing, and Done saves one with only its date", async () => {
  const { expectAccessible, stored, tap, user } = await renderDay();
  for (const dismiss of [
    () => tap("Cancel"),
    () => user.keyboard("{Escape}"),
  ]) {
    await tap("Add encounter");
    expect(chosen("Activity")).toEqual([]);
    await tap("Partnered");
    await dismiss();
    expect(form()).toBeNull();
    expect(document.activeElement?.textContent).toBe("Add encounter");
  }
  expect(await stored()).toEqual([]);

  await tap("Add encounter");
  within(screen.getByRole("dialog", { name: "New encounter" })).getByText(
    "Thursday, Dec 10",
  );
  await expectAccessible();
  await tap("Done");
  await screen.findByRole("button", { name: "Add another encounter" });
  expect(form()).toBeNull();
  within(screen.getByRole("status")).getByText("Saved");
  expect(await stored()).toEqual([{ date: "2026-12-10" }]);
});

test("every answer can be chosen, cleared and saved, and No method used replaces the other methods", async () => {
  const { stored, tap } = await renderDay();
  await tap("Add encounter");
  for (const [group, answer] of [
    ["Activity", "Solo"],
    ["Orgasm", "No"],
    ["Or", "No method used"],
  ] as const) {
    await tap(answer);
    expect(chosen(group)).toEqual([answer]);
    await tap(answer);
    expect(chosen(group)).toEqual([]);
  }
  await tap("Choose methods");
  await tap("Condom");
  await tap("Implant");
  await tap("No method used");
  expect(chosen("Barrier")).toEqual([]);
  expect(chosen("Hormonal")).toEqual([]);
  expect(chosen("Or")).toEqual(["No method used"]);
  await tap("Implant");
  expect(chosen("Or")).toEqual([]);
  await tap("Unsure");
  await tap("Done");
  await screen.findByRole("button", { name: "Add another encounter" });
  expect(await stored()).toEqual([
    {
      date: "2026-12-10",
      ownOrgasm: "unsure",
      reportedProtectionMethods: ["implant"],
    },
  ]);
});

test("Choose methods opens every group at once, and Show fewer keeps the chosen methods in view", async () => {
  const { expectAccessible, tap } = await renderDay();
  await tap("Add encounter");
  expect(groupNames()).toEqual(["Activity", "Orgasm", "Or"]);

  await tap("Choose methods");
  const names = ["Barrier", "Hormonal", "Non-hormonal", "After sex", "Other"];
  expect(groupNames()).toEqual(["Activity", "Orgasm", ...names, "Or"]);
  expect(
    names.map(
      (name) =>
        within(screen.getByRole("group", { name })).getAllByRole("button")
          .length,
    ),
  ).toEqual(groups.map(({ methods }) => methods.length));
  await tap("Condom");
  await tap("Contraceptive pill");
  await expectAccessible();

  await tap("Show fewer");
  expect(groupNames()).toEqual(["Activity", "Orgasm", "Chosen methods", "Or"]);
  expect(chosen("Chosen methods")).toEqual(["Condom", "Contraceptive pill"]);
  await tap("Condom");
  expect(chosen("Chosen methods")).toEqual(["Contraceptive pill"]);
  expect(document.activeElement?.textContent).toBe("Show all methods");
});

test("a future day offers no encounter", async () => {
  await renderDay({ date: "2026-12-24" });
  await screen.findByText(/^You can log this day/);
  expect(card()).toBeNull();
  expect(screen.queryByRole("button", { name: /encounter/ })).toBeNull();
});

test("a save still pending after 1 second shows Saving…, and the form stays open until it is saved", async () => {
  const { device, tap, user } = await renderDay();
  await tap("Add encounter");
  await tap("Partnered");
  const { promise, resolve } = Promise.withResolvers<undefined>();
  device.held = promise.then(() => undefined);
  const done = screen.getByRole("button", { name: "Done" });
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  act(() => {
    done.click();
  });
  act(() => {
    vi.advanceTimersByTime(999);
  });
  expect(formStatus()).toBe("");
  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(formStatus()).toBe("Saving…");
  vi.useRealTimers();

  await tap("Cancel");
  await user.keyboard("{Escape}");
  await tap("Solo");
  expect(form()).not.toBeNull();
  expect(chosen("Activity")).toEqual(["Partnered"]);
  resolve(undefined);
  await screen.findByRole("button", { name: "Add another encounter" });
  expect(rows()).toEqual([["Partnered"]]);
});

test("a failed save keeps the answers and is never Saved, and Retry saves them once", async () => {
  const { device, expectAccessible, stored, tap } = await renderDay();
  await tap("Add encounter");
  await tap("Partnered");
  device.failing = true;
  await tap("Done");
  expect((await screen.findByRole("alert")).textContent).toBe(
    "!Encounter wasn’t savedYour answers are still here.Retry",
  );
  expect(formStatus()).toBe("!Not saved");
  expect(chosen("Activity")).toEqual(["Partnered"]);
  expect(await stored()).toEqual([]);
  await expectAccessible();

  device.failing = false;
  await tap("Retry");
  await screen.findByRole("button", { name: "Add another encounter" });
  expect(await stored()).toEqual([
    { date: "2026-12-10", activityLabel: "partnered" },
  ]);
});

test("a save refused by a sign-out in another tab shows neither Saved nor an alert", async () => {
  const refused = vi.fn<AccountSession["addEncounter"]>(() =>
    Promise.resolve({ kind: "fenced" }),
  );
  const { tap } = await renderDay({ addEncounter: refused });
  await tap("Add encounter");
  const done = screen.getAllByRole("button", { name: "Done" }).at(-1);
  await act(async () => {
    done?.click();
    await refused.mock.results[0]?.value;
  });
  await act(async () => {
    done?.click();
    await refused.mock.results[1]?.value;
  });
  expect(refused).toHaveBeenCalledTimes(2);
  expect(form()).not.toBeNull();
  expect(formStatus()).toBe("");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("encounters that cannot be read say so instead of offering a new one", async () => {
  await renderDay({
    observeEncounters: (_, listener) => {
      listener({ kind: "storage-failed", code: "unavailable" });
      return () => undefined;
    },
  });
  await screen.findByRole("alert");
  expect(card()).toBeNull();
});

test("a row opens exactly its own answers, and Cancel or a dismissal changes nothing", async () => {
  const { add, expectAccessible, openRow, stored, tap, user } =
    await renderDay();
  await add(detailed, solo);
  await openRow(1);
  expect(editForm()).not.toBeNull();
  expect(chosen("Activity")).toEqual(["Partnered"]);
  expect(chosen("Orgasm")).toEqual(["Yes"]);
  expect(chosen("Chosen methods")).toEqual(["Condom", "Contraceptive pill"]);
  expect(chosen("Or")).toEqual([]);
  await expectAccessible();
  await tap("Solo");
  await tap("Cancel");
  expect(editForm()).toBeNull();
  expect(document.activeElement?.textContent).toMatch(/^Edit encounter 1,/);

  await openRow(2);
  expect(chosen("Activity")).toEqual(["Solo"]);
  expect(chosen("Orgasm")).toEqual([]);
  expect(groupNames()).toEqual(["Activity", "Orgasm", "Or"]);
  await tap("No method used");
  await user.keyboard("{Escape}");
  expect(editForm()).toBeNull();
  expect(await stored()).toEqual([detailed, solo]);
});

test("Done replaces only the opened encounter in its place, and every answer can be cleared", async () => {
  const { add, openRow, stored, tap } = await renderDay();
  await add(detailed, detailed);
  await openRow(1);
  for (const answer of ["Partnered", "Yes", "Condom", "Contraceptive pill"])
    await tap(answer);
  await tap("Done");
  await screen.findByRole("button", { name: /^Edit encounter 1, ?Encounter$/ });
  expect(editForm()).toBeNull();
  within(screen.getByRole("status")).getByText("Saved");
  expect(await stored()).toEqual([{ date: "2026-12-10" }, detailed]);
});

test("a saved method that is cleared stays in view, not chosen, until the form closes", async () => {
  const { add, openRow, tap } = await renderDay();
  await add(detailed);
  await openRow(1);
  const condom = () =>
    within(screen.getByRole("group", { name: "Chosen methods" })).queryByRole(
      "button",
      { name: "Condom" },
    );
  await tap("Condom");
  expect(condom()?.getAttribute("aria-pressed")).toBe("false");
  expect(document.activeElement).toBe(condom());
  expect(chosen("Chosen methods")).toEqual(["Contraceptive pill"]);
  await tap("Show all methods");
  await tap("Implant");
  await tap("Show fewer");
  expect(chosen("Chosen methods")).toEqual(["Contraceptive pill", "Implant"]);
  expect(condom()).not.toBeNull();
  await tap("Done");
  await screen.findByText("Contraceptive pill, Implant");
  await openRow(1);
  expect(condom()).toBeNull();
});

test("an encounter that changed in another tab refuses the save, with Done disabled and no Retry", async () => {
  const { add, changeInAnotherTab, expectAccessible, openRow, stored, tap } =
    await renderDay();
  await add(detailed);
  await openRow(1);
  await changeInAnotherTab();
  await tap("Done");
  expect((await screen.findByRole("alert")).textContent).toBe(
    "!This encounter changed in another tabNothing was saved. Cancel to see the change.",
  );
  expect(formStatus()).toBe("!Not saved");
  expect(
    screen.getByRole("button", { name: "Done" }).hasAttribute("disabled"),
  ).toBe(true);
  expect(document.activeElement).toBe(editForm());
  expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  await expectAccessible();
  await tap("Cancel");
  expect(rows()).toEqual([["Encounter", "Orgasm: Unsure"]]);
  expect(await stored()).toEqual([{ date: "2026-12-10", ownOrgasm: "unsure" }]);
});

test("Delete encounter asks first and names the saved encounter, and Cancel or turning the section off deletes nothing", async () => {
  const { add, expectAccessible, openRow, stored, tap, turn } =
    await renderDay();
  const plain = { date: "2026-12-10" } as const;
  await add(detailed, solo, plain);
  for (const [index, name] of [
    "The partnered encounter",
    "The solo encounter",
    "The encounter",
  ].entries()) {
    await openRow(index + 1);
    await tap("Delete encounter");
    expect(question()?.textContent).toContain(
      `${name} on December 10 will be removed from your history. This can’t be undone.`,
    );
    if (index === 0) await expectAccessible();
    await tap("Cancel");
    expect(question()).toBeNull();
    expect(document.activeElement?.textContent).toBe("Delete encounter");
    await tap("Cancel");
  }
  await openRow(1);
  await tap("Delete encounter");
  await turn(false);
  expect(question()).toBeNull();
  expect(editForm()).toBeNull();
  await turn(true);
  await screen.findByRole("button", { name: "Add another encounter" });
  expect(await stored()).toEqual([detailed, solo, plain]);
});

test("confirming deletes only that encounter once it is committed, and returns to the day", async () => {
  const { add, device, openRow, stored, tap, user } = await renderDay();
  await add(detailed, solo);
  await openRow(1);
  await tap("Delete encounter");
  const { promise, resolve } = Promise.withResolvers<undefined>();
  device.held = promise.then(() => undefined);
  await tap("Delete encounter");
  await tap("Cancel");
  await user.keyboard("{Escape}");
  expect(question()).not.toBeNull();
  expect(screen.queryByText("Encounter deleted")).toBeNull();
  resolve(undefined);
  await screen.findByText("Encounter deleted");
  await screen.findByRole("button", { name: /^Edit encounter 1, ?Solo$/ });
  expect(rows()).toEqual([["Solo"]]);
  expect(question()).toBeNull();
  expect(editForm()).toBeNull();
  expect(document.activeElement?.textContent).toBe("Add another encounter");
  expect(await stored()).toEqual([solo]);
});

test("a failed delete keeps the encounter and offers Retry, and a changed one offers none", async () => {
  const {
    add,
    changeInAnotherTab,
    device,
    expectAccessible,
    openRow,
    stored,
    tap,
  } = await renderDay();
  await add(detailed);
  await openRow(1);
  await tap("Delete encounter");
  device.failing = true;
  await tap("Delete encounter");
  expect((await screen.findByRole("alert")).textContent).toBe(
    "!Not deletedThis encounter is still recorded. Try again.",
  );
  await expectAccessible();
  expect(await stored()).toEqual([detailed]);
  device.failing = false;
  await changeInAnotherTab();
  await tap("Retry");
  await screen.findByText("This encounter changed in another tab");
  expect(screen.getByRole("alert").textContent).toContain(
    "Nothing was deleted. Cancel to see the change.",
  );
  expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  expect(screen.queryByText("Encounter deleted")).toBeNull();
  expect(await stored()).toHaveLength(1);
});

test("a delete refused by a sign-out in another tab reports no deletion and shows no alert", async () => {
  const refused = vi.fn<AccountSession["deleteEncounter"]>(() =>
    Promise.resolve({ kind: "fenced" }),
  );
  const { add, openRow, tap } = await renderDay({ deleteEncounter: refused });
  await add(detailed);
  await openRow(1);
  await tap("Delete encounter");
  await tap("Delete encounter");
  await act(async () => {
    await refused.mock.results[0]?.value;
  });
  expect(refused).toHaveBeenCalledOnce();
  expect(question()).not.toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByText("Encounter deleted")).toBeNull();
});
