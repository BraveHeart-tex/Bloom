import { parseCalendarDate } from "@bloom/domain";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { act, screen, within } from "@testing-library/react";
import { expect, onTestFinished, test, vi } from "vitest";
import { quotaExceeded } from "../local/test-support/account-stores";
import { openTestAccount } from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { DayDetailDrawer } from "./day-detail.tsx";

async function renderDay(date = "2026-12-05") {
  const device = { failing: false, held: Promise.resolve() };
  const { account, close, storage } = await openTestAccount({
    clock: localClock("2026-12-22", "12:00", "UTC"),
    probes: {
      afterValidation: () => device.held,
      beforeCommit: () => {
        if (device.failing) quotaExceeded();
      },
    },
  });
  onTestFinished(close);
  const day = parseCalendarDate(date);
  if (!day) throw new Error(`${date} is not a date`);
  const rendered = renderComponent(
    <DayDetailDrawer
      isOpen
      opening={0}
      account={account}
      periods={[]}
      gaps={[]}
      day={day}
      onClose={() => undefined}
    />,
  );
  const tap = async (name: string) =>
    rendered.user.click(await screen.findByRole("button", { name }));
  const hold = () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    device.held = promise.then(() => undefined);
    return () => {
      resolve(undefined);
    };
  };
  const stored = async () => {
    const read = await account.readObservation(day);
    if (read.kind !== "read") return read.kind;
    const { flow, spotting, symptoms, mood, energy, discharge } =
      read.value ?? {};
    return { flow, spotting, symptoms, mood, energy, discharge };
  };
  return { ...rendered, account, day, device, hold, storage, stored, tap };
}

const status = (text: string) =>
  within(screen.getByRole("status")).findByText(text);
const visibleStatus = () =>
  within(screen.getByRole("status")).queryByText(/./, { ignore: ".sr-only" })
    ?.textContent;
const chosen = (group: string) =>
  within(screen.getByRole("group", { name: group }))
    .queryAllByRole("button", { pressed: true })
    .map(({ textContent }) => textContent);

const clearingLine = "To clear an answer, tap it again.";

test("tapping the chosen spotting answer again returns it to not recorded", async () => {
  const { stored, tap, expectAccessible } = await renderDay();

  await tap("Not noticed");
  await status("Saved");
  expect(chosen("Spotting")).toEqual(["Not noticed"]);
  expect(await stored()).toEqual({ spotting: "no-spotting-noticed" });
  screen.getByText(clearingLine);
  await expectAccessible();

  await tap("Not noticed");
  await status("Saved");
  expect(chosen("Spotting")).toEqual([]);
  expect(await stored()).toEqual({});
  expect(screen.queryByText(clearingLine)).toBeNull();
});

const symptomTile = (name: string | RegExp) =>
  within(screen.getByRole("group", { name: "Symptoms" })).getByRole("button", {
    name,
  });
const severityLines = () =>
  screen
    .queryAllByRole("group", { name: /, intensity$/ })
    .map((line) => line.getAttribute("aria-label"));

test("one severity line edits the symptom tapped last, and the others show theirs", async () => {
  const { stored, tap, expectAccessible } = await renderDay();
  await tap("Cramps or pain");
  await tap("Moderate");
  await tap("Headache");
  expect(severityLines()).toEqual(["Headache, intensity"]);
  expect(chosen("Headache, intensity")).toEqual([]);
  symptomTile("Cramps or pain Moderate");

  await tap("Mild");
  await status("Saved");
  symptomTile("Headache");
  const logged = {
    symptoms: { headache: "mild", "cramps-pain": "moderate" },
  };
  expect(await stored()).toEqual(logged);

  await tap("Cramps or pain Moderate");
  expect(severityLines()).toEqual(["Cramps or pain, intensity"]);
  expect(chosen("Cramps or pain, intensity")).toEqual(["Moderate"]);
  symptomTile("Cramps or pain");
  symptomTile("Headache Mild");
  await tap("Cramps or pain");
  expect(await stored()).toEqual(logged);
  await expectAccessible();
});

test.each([
  ["Lower back pain", "lower-back-pain"],
  ["Leg pain", "leg-pain"],
])(
  "%s is saved with one tap, and its severity can be set and removed",
  async (name, symptom) => {
    const { stored, tap } = await renderDay();
    await tap(name);
    await status("Saved");
    expect(await stored()).toEqual({ symptoms: { [symptom]: "unspecified" } });

    await tap("Moderate");
    await status("Saved");
    expect(await stored()).toEqual({ symptoms: { [symptom]: "moderate" } });

    await tap("Moderate");
    await status("Saved");
    expect(await stored()).toEqual({ symptoms: { [symptom]: "unspecified" } });

    await tap(`Remove ${name}`);
    await status("Saved");
    expect(await stored()).toEqual({});
  },
);

test("the symptoms are three to a row, and the severity line has no pointer to a tile", async () => {
  const { tap } = await renderDay();
  await tap("Lower back pain");
  const tiles = screen.getByRole("group", { name: "Symptoms" });
  expect(tiles.classList).toContain("grid-cols-3");
  expect(tiles.classList).not.toContain("grid-cols-4");
  const line = screen.getByRole("group", {
    name: "Lower back pain, intensity",
  }).parentElement;
  expect(line?.querySelector(":scope > svg")).toBeNull();
});

test("the moods are four to a row, and two in a narrow card", async () => {
  await renderDay();
  const tiles = await screen.findByRole("group", { name: "Mood" });
  expect(tiles.classList).toContain("grid-cols-4");
  expect(tiles.classList).not.toContain("grid-cols-3");
  expect(tiles.classList).toContain("@max-[17rem]:grid-cols-2");
});

test("Remove clears the symptom with its severity and returns focus to its tile", async () => {
  const { stored, tap } = await renderDay();
  for (const name of ["Bloating", "Headache", "Severe"]) await tap(name);
  await tap("Remove Headache");
  await status("Saved");
  expect(severityLines()).toEqual([]);
  expect(document.activeElement).toBe(symptomTile("Headache"));
  expect(await stored()).toEqual({ symptoms: { bloating: "unspecified" } });

  await tap("Headache");
  expect(chosen("Headache, intensity")).toEqual([]);
});

test("a severity that is not saved stays marked once another symptom is edited", async () => {
  const { device, tap } = await renderDay();
  await tap("Headache");
  await status("Saved");
  device.failing = true;
  await tap("Mild");
  await status("Not saved");
  symptomTile("Headache");
  await tap("Bloating");
  expect(symptomTile("Headache, not saved Mild").ariaPressed).toBe("true");
});

test("each save is announced only once it is committed, with no visible status or toast", async () => {
  const { hold, stored, tap, expectAccessible } = await renderDay();
  const status = await screen.findByRole("status");

  for (const [choice, before, after] of [
    ["Light", undefined, "light"],
    ["Heavy", "light", "heavy"],
  ] as const) {
    const release = hold();
    await tap(choice);
    expect(chosen("Flow")).toEqual([choice]);
    expect(status.textContent).toBe("");
    expect(await stored()).toEqual({ flow: before });

    release();
    await within(status).findByText("Saved");
    expect(visibleStatus()).toBeUndefined();
    expect(screen.queryByRole("dialog", { name: /^Flow/ })).toBeNull();
    expect(await stored()).toEqual({ flow: after });
  }
  await expectAccessible();
});

test("a save still pending after 1 second shows Saving… until it finishes", async () => {
  const { hold, expectAccessible } = await renderDay();
  const light = await screen.findByRole("button", { name: "Light" });
  const release = hold();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const pass = (milliseconds: number) => {
    act(() => {
      vi.advanceTimersByTime(milliseconds);
    });
  };

  act(() => {
    light.click();
  });
  pass(999);
  expect(visibleStatus()).toBeUndefined();
  pass(1);
  expect(visibleStatus()).toBe("Saving…");

  vi.useRealTimers();
  await expectAccessible();
  expect(visibleStatus()).toBe("Saving…");
  release();
  await status("Saved");
  expect(visibleStatus()).toBeUndefined();
});

test("a failed save is never Saved, also once another field saves, and Retry saves it", async () => {
  const { device, stored, tap, expectAccessible } = await renderDay();
  await tap("Light");
  await status("Saved");

  device.failing = true;
  await tap("Heavy");
  await status("Not saved");
  expect(chosen("Flow")).toEqual(["!Heavy, not saved"]);
  expect(screen.getByRole("alert").textContent).toBe("!Flow wasn’t savedRetry");
  expect(await stored()).toEqual({ flow: "light" });
  await expectAccessible();

  device.failing = false;
  await tap("Noticed");
  await screen.findByRole("button", { name: "Noticed", pressed: true });
  await status("Not saved");
  await tap("Retry");
  await status("Saved");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(document.activeElement?.textContent).toBe("Done");
  expect(await stored()).toEqual({
    flow: "heavy",
    spotting: "spotting-noticed",
  });
});

test("a failed clear marks the answer that is still recorded", async () => {
  const { device, stored, tap } = await renderDay();
  await tap("Headache");
  await tap("Severe");
  await status("Saved");

  device.failing = true;
  await tap("Severe");
  await status("Not saved");
  screen.getByRole("button", { name: "Severe, not saved", pressed: false });
  await tap("Remove Headache");
  await screen.findByRole("button", {
    name: "Headache, not saved",
    pressed: false,
  });
  expect(await stored()).toEqual({ symptoms: { headache: "severe" } });
});

test("a refused choice that is tapped away again leaves nothing to retry", async () => {
  const { device, stored, tap } = await renderDay();
  device.failing = true;
  await tap("Light");
  await status("Not saved");

  await tap("Light, not saved");
  await screen.findByText(
    (_, element) => element?.role === "status" && element.textContent === "",
  );
  expect(screen.queryByRole("alert")).toBeNull();
  expect(chosen("Flow")).toEqual([]);
  expect(await stored()).toEqual({});
});

test("a saved period is no longer called Saved once a choice is not saved", async () => {
  const { device, tap } = await renderDay();
  await tap("Record period");
  await tap("Save period");
  await status("Saved");

  device.failing = true;
  await tap("Light");
  await status("Not saved");
  expect(screen.getByRole("status").textContent).toBe("!Not saved");
});

test("quick changes end on the last choice of each field, on screen and in storage", async () => {
  const { hold, stored, tap } = await renderDay();
  const release = hold();

  await tap("Light");
  await tap("Heavy");
  await tap("Bloating");
  await tap("Medium");
  expect(chosen("Flow")).toEqual(["Medium"]);
  release();
  await status("Saved");

  expect(chosen("Flow")).toEqual(["Medium"]);
  expect(await stored()).toEqual({
    flow: "medium",
    symptoms: { bloating: "unspecified" },
  });
});

test("Energy choices replace each other and tapping the chosen tile clears it", async () => {
  const { stored, tap, expectAccessible } = await renderDay();
  for (const [label, value] of [
    ["Low", "low"],
    ["Usual", "usual"],
    ["High", "high"],
  ] as const) {
    await tap(label);
    await status("Saved");
    expect(chosen("Energy")).toEqual([label]);
    expect(await stored()).toEqual({ energy: value });
  }
  await expectAccessible();
  await tap("High");
  await status("Saved");
  expect(chosen("Energy")).toEqual([]);
  expect(await stored()).toEqual({});
});

test("every field is its own card with its choices in view and nothing to expand", async () => {
  const { expectAccessible } = await renderDay();
  await screen.findByRole("region", { name: "Flow" });

  expect(
    screen.getAllByRole("region").map((card) => [
      within(card).getByRole("heading").textContent,
      within(card)
        .getAllByRole("button")
        .map(({ textContent }) => textContent),
    ]),
  ).toEqual([
    ["Period", ["Record period"]],
    ["Flow", ["None", "Light", "Medium", "Heavy", "Noticed", "Not noticed"]],
    [
      "Symptoms",
      [
        "Cramps or pain",
        "Lower back pain",
        "Leg pain",
        "Headache",
        "Bloating",
        "Breast tenderness",
      ],
    ],
    [
      "Mood",
      [
        "Happy",
        "Calm",
        "Neutral",
        "Irritable",
        "Anxious",
        "Sad",
        "Sensitive",
        "Mood swings",
      ],
    ],
    ["Energy", ["Low", "Usual", "High"]],
    [
      "Discharge",
      [
        "Sticky Thick and tacky",
        "Creamy Smooth, like lotion",
        "Watery Thin and wet",
        "Stretchy Slippery, like egg white",
        "None noticed",
        "Not sure",
      ],
    ],
  ]);
  expect(screen.queryByRole("button", { expanded: true })).toBeNull();
  expect(screen.queryByRole("button", { expanded: false })).toBeNull();
  expect(screen.queryByText("Not logged")).toBeNull();
  await expectAccessible();
});

test("the line about clearing stays away while only symptoms are logged", async () => {
  const { stored, tap } = await renderDay();
  await tap("Headache");
  await status("Saved");
  expect(await stored()).toEqual({ symptoms: { headache: "unspecified" } });
  expect(screen.queryByText(clearingLine)).toBeNull();
});

test("None noticed and Not sure replace the textures, and a texture replaces them", async () => {
  const { stored, tap } = await renderDay();

  await tap("Creamy Smooth, like lotion");
  await tap("Sticky Thick and tacky");
  await status("Saved");
  expect(await stored()).toEqual({ discharge: ["sticky", "creamy"] });

  await tap("None noticed");
  await status("Saved");
  expect(chosen("Discharge")).toEqual([]);
  expect(await stored()).toEqual({ discharge: ["none-noticed"] });

  await tap("Not sure");
  await status("Saved");
  expect(chosen("Discharge, no texture")).toEqual(["Not sure"]);
  expect(await stored()).toEqual({ discharge: ["not-sure"] });

  await tap("Watery Thin and wet");
  await status("Saved");
  expect(chosen("Discharge, no texture")).toEqual([]);
  expect(await stored()).toEqual({ discharge: ["watery"] });
});

test.each([
  ["Calm", { mood: ["calm"] }],
  ["Sensitive", { mood: ["sensitive"] }],
  ["Mood swings", { mood: ["mood-swings"] }],
  ["Usual", { energy: "usual" }],
  ["Not sure", { discharge: ["not-sure"] }],
])(
  "the line about clearing shows only while %s is logged",
  async (answer, logged) => {
    const { stored, tap } = await renderDay();
    await screen.findByRole("region", { name: "Discharge" });
    expect(screen.queryByText(clearingLine)).toBeNull();

    await tap(answer);
    await status("Saved");
    screen.getByText(clearingLine);
    expect(await stored()).toEqual(logged);

    await tap(answer);
    await status("Saved");
    expect(screen.queryByText(clearingLine)).toBeNull();
    expect(await stored()).toEqual({});
  },
);

test.each([
  ["Calm", "Calm, not saved", "Calm"],
  ["Sensitive", "Sensitive, not saved", "Sensitive"],
  ["Mood swings", "Mood swings, not saved", "Mood swings"],
  ["Low", "Low, not saved", "Energy"],
  ["Sticky Thick and tacky", "Sticky, not saved Thick and tacky", "Sticky"],
  ["None noticed", "None noticed, not saved", "Discharge"],
])(
  "a failed save of %s marks it as %s and names %s",
  async (answer, marked, named) => {
    const { device, stored, tap } = await renderDay();
    device.failing = true;
    await tap(answer);
    await status("Not saved");
    screen.getByRole("button", { name: marked, pressed: true });
    expect(screen.getByRole("alert").textContent).toBe(
      `!${named} wasn’t savedRetry`,
    );
    expect(await stored()).toEqual({});
    expect(screen.queryByText(clearingLine)).toBeNull();
  },
);

test.each([
  { change: "adding", wasLogged: false, expected: ["sticky", "creamy"] },
  { change: "clearing", wasLogged: true, expected: ["creamy"] },
])(
  "retrying $change Sticky keeps Creamy logged in another tab",
  async ({ wasLogged, expected }) => {
    const { account, day, device, stored, tap } = await renderDay();
    if (wasLogged) {
      await tap("Sticky Thick and tacky");
      await status("Saved");
    }

    device.failing = true;
    await tap("Sticky Thick and tacky");
    await status("Not saved");

    device.failing = false;
    const before = await account.readObservation(day);
    if (before.kind !== "read") throw new Error(before.kind);
    const changed = await account.setObservationField({
      date: day,
      expectedRevision: before.value?.revision,
      field: "discharge",
      value: wasLogged ? ["sticky", "creamy"] : ["creamy"],
    });
    if (changed.kind !== "committed") throw new Error(changed.kind);
    const marked = await account.setObservationField({
      date: day,
      expectedRevision: changed.value.observation?.revision,
      field: "flow",
      value: "light",
    });
    expect(marked.kind).toBe("committed");
    await screen.findByRole("button", { name: "Light", pressed: true });

    await tap("Retry");
    await status("Saved");
    expect(await stored()).toMatchObject({ discharge: expected });
  },
);

test("a change in another tab is shown, and the next choice keeps it", async () => {
  const { account, day, stored, tap } = await renderDay();
  await screen.findByRole("group", { name: "Flow" });

  const changed = await account.setObservationField({
    date: day,
    field: "symptoms",
    value: { headache: "mild" },
  });
  expect(changed.kind).toBe("committed");
  await screen.findByRole("button", { name: "Headache Mild", pressed: true });
  expect(severityLines()).toEqual([]);
  await tap("Bloating");
  await status("Saved");

  expect(await stored()).toEqual({
    symptoms: { headache: "mild", bloating: "unspecified" },
  });
});

test("a future day offers no logging and says from when it can be logged", async () => {
  await renderDay("2026-12-24");

  screen.getByText("You can log this day or record a period from December 24.");
  expect(
    screen.getAllByRole("button").map(({ textContent }) => textContent),
  ).toEqual(["Done"]);
  expect(screen.getAllByRole("region").map((card) => card.textContent)).toEqual(
    [
      "PeriodNone recordedYou can log this day or record a period from December 24.",
    ],
  );
});

test("a day that cannot be read says so instead of showing nothing logged", async () => {
  const { account, day } = await renderDay();
  renderComponent(
    <DayDetailDrawer
      isOpen
      opening={0}
      account={{
        ...account,
        observeObservation: (_, listener) => {
          listener({ kind: "storage-failed", code: "unavailable" });
          return () => undefined;
        },
      }}
      periods={[]}
      gaps={[]}
      day={day}
      onClose={() => undefined}
    />,
  );

  expect(
    await screen.findByText("Bloom could not open its storage"),
  ).toBeDefined();
});

test.each([
  {
    taps: ["Sticky Thick and tacky", "Creamy Smooth, like lotion"],
    erase: "None noticed",
    message: "Discharge set to None noticed",
    logged: { discharge: ["sticky", "creamy"] },
  },
  {
    taps: [
      "Sticky Thick and tacky",
      "Creamy Smooth, like lotion",
      "Watery Thin and wet",
    ],
    erase: "Not sure",
    message: "Discharge set to Not sure",
    logged: { discharge: ["sticky", "creamy", "watery"] },
  },
  {
    taps: ["Light", "Headache", "Moderate"],
    erase: "Remove Headache",
    message: "Headache removed",
    logged: { flow: "light", symptoms: { headache: "moderate" } },
  },
])(
  "$message offers Undo, which restores every erased answer",
  async ({ taps, erase, message, logged }) => {
    const { stored, tap, expectAccessible } = await renderDay();
    for (const name of taps) await tap(name);
    await status("Saved");
    expect(await stored()).toEqual(logged);

    await tap(erase);
    const toast = await screen.findByRole("dialog", { name: message });
    expect(toast.closest('[aria-live="polite"]')).not.toBeNull();
    expect(await stored()).not.toEqual(logged);
    await expectAccessible();

    await tap("Undo");
    await status("Undone");
    expect(visibleStatus()).toBe("Undone");
    expect(await stored()).toEqual(logged);
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  },
);

test.each([
  { change: "a first answer", taps: ["Light"] },
  { change: "a replaced answer", taps: ["Light", "Heavy"] },
  { change: "a cleared answer", taps: ["Noticed", "Noticed"] },
  { change: "a changed severity", taps: ["Headache", "Mild", "Severe"] },
  { change: "a cleared severity", taps: ["Headache", "Mild", "Mild"] },
  {
    change: "a symptom without severity",
    taps: ["Headache", "Remove Headache"],
  },
  { change: "a removed mood", taps: ["Calm", "Sad", "Calm"] },
  {
    change: "one of two textures",
    taps: [
      "Sticky Thick and tacky",
      "Creamy Smooth, like lotion",
      "Sticky Thick and tacky",
    ],
  },
  {
    change: "one texture replaced by None noticed",
    taps: ["Sticky Thick and tacky", "None noticed"],
  },
  {
    change: "None noticed replaced by a texture",
    taps: ["None noticed", "Sticky Thick and tacky"],
  },
])("$change offers no Undo", async ({ taps }) => {
  const { tap } = await renderDay();
  for (const name of taps) {
    await tap(name);
    await status("Saved");
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  }
});

test("the next change ends an offered Undo", async () => {
  const { tap } = await renderDay();
  for (const name of ["Headache", "Severe"]) await tap(name);
  await status("Saved");
  await tap("Remove Headache");
  await screen.findByRole("button", { name: "Undo" });

  await tap("Light");
  await status("Saved");
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
});

test("Undo reports a change from another tab and preserves both changes", async () => {
  const { account, day, storage, stored, tap } = await renderDay();
  for (const name of ["Bloating", "Headache", "Mild"]) await tap(name);
  await status("Saved");
  await tap("Remove Headache");
  await screen.findByRole("dialog", { name: "Headache removed" });

  const elsewhere = await openTestAccount({
    storage,
    accountId: account.accountId,
  });
  onTestFinished(elsewhere.close);
  const read = await elsewhere.account.readObservation(day);
  if (read.kind !== "read") throw new Error(read.kind);
  const saved = await elsewhere.account.setObservationField({
    date: day,
    field: "flow",
    value: "medium",
    expectedRevision: read.value?.revision,
  });
  expect(saved.kind).toBe("committed");
  await tap("Undo");

  const alert = await screen.findByRole("alert");
  within(alert).getByText("Not undone");
  within(alert).getByText("This day changed in another tab.");
  expect(within(alert).queryByRole("button", { name: "Retry" })).toBeNull();
  expect(await stored()).toEqual({
    flow: "medium",
    symptoms: { bloating: "unspecified" },
  });
  await tap("Close");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("an undo that fails to save keeps the change and can be retried", async () => {
  const { device, stored, tap } = await renderDay();
  for (const name of ["Headache", "Mild"]) await tap(name);
  await status("Saved");
  await tap("Remove Headache");
  await screen.findByRole("dialog", { name: "Headache removed" });

  device.failing = true;
  await tap("Undo");
  within(await screen.findByRole("alert")).getByText("Not undone");
  expect(await stored()).toEqual({});

  device.failing = false;
  await tap("Retry");
  await status("Undone");
  expect(await stored()).toEqual({ symptoms: { headache: "mild" } });
});
