import { parseCalendarDate } from "@bloom/domain";
import { localClock } from "@bloom/domain/test-support/calendar-dates";
import { screen, within } from "@testing-library/react";
import { expect, onTestFinished, test } from "vitest";
import { Drawer, DrawerContent } from "#ui/drawer";
import { quotaExceeded } from "../local/test-support/account-stores";
import { openTestAccount } from "../local/test-support/fake-indexeddb";
import { renderComponent } from "../test-support/render-component.ts";
import { DayDetail } from "./day-detail.tsx";

async function renderDay(date = "2026-12-05") {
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
  const day = parseCalendarDate(date);
  if (!day) throw new Error(`${date} is not a date`);
  const rendered = renderComponent(
    <Drawer open>
      <DrawerContent size="full">
        <DayDetail
          account={account}
          periods={[]}
          day={day}
          onDone={() => undefined}
        />
      </DrawerContent>
    </Drawer>,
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
    const { flow, spotting, symptoms } = read.value ?? {};
    return { flow, spotting, symptoms };
  };
  return { ...rendered, account, day, device, hold, stored, tap };
}

const status = (text: string) =>
  within(screen.getByRole("status")).findByText(text);
const chosen = (group: string) =>
  within(screen.getByRole("group", { name: group }))
    .queryAllByRole("button", { pressed: true })
    .map(({ textContent }) => textContent);

test("tapping the chosen spotting answer again returns it to not recorded", async () => {
  const { stored, tap, expectAccessible } = await renderDay();

  await tap("Not noticed");
  await status("Saved");
  expect(chosen("Spotting")).toEqual(["Not noticed"]);
  expect(await stored()).toEqual({ spotting: "no-spotting-noticed" });
  screen.getByText("Tap a choice again to clear it.");
  await expectAccessible();

  await tap("Not noticed");
  await status("Saved");
  expect(chosen("Spotting")).toEqual([]);
  expect(await stored()).toEqual({});
  expect(screen.queryByText("Tap a choice again to clear it.")).toBeNull();
});

test("a chosen symptom shows its intensity, and clearing the symptom clears it", async () => {
  const { stored, tap } = await renderDay();
  const intensity = "Cramps or pain, intensity";

  await tap("Cramps or pain");
  await tap("Moderate");
  await tap("Headache");
  await status("Saved");
  expect(chosen(intensity)).toEqual(["Moderate"]);
  expect(await stored()).toEqual({
    symptoms: { headache: "unspecified", "cramps-pain": "moderate" },
  });

  await tap("Cramps or pain");
  await status("Saved");
  expect(screen.queryByRole("group", { name: intensity })).toBeNull();
  expect(await stored()).toEqual({ symptoms: { headache: "unspecified" } });

  await tap("Cramps or pain");
  await status("Saved");
  expect(chosen(intensity)).toEqual([]);
});

test("Saved is shown only once the save is committed", async () => {
  const { hold, stored, tap } = await renderDay();
  const release = hold();

  await tap("Light");
  await status("Saving…");
  expect(chosen("Flow")).toEqual(["Light"]);
  expect(await stored()).toEqual({});
  expect(screen.queryByText("Saved")).toBeNull();

  release();
  await status("Saved");
  expect(await stored()).toEqual({ flow: "light" });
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
  await tap("Headache");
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

test("a change in another tab is shown, and the next choice keeps it", async () => {
  const { account, day, stored, tap } = await renderDay();
  await screen.findByRole("group", { name: "Flow" });

  const changed = await account.setObservationField({
    date: day,
    field: "symptoms",
    value: { headache: "mild" },
  });
  expect(changed.kind).toBe("committed");
  await screen.findByRole("button", { name: "Mild", pressed: true });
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
});

test("a day that cannot be read says so instead of showing nothing logged", async () => {
  const { account, day } = await renderDay();
  renderComponent(
    <Drawer open>
      <DrawerContent size="full">
        <DayDetail
          account={{
            ...account,
            observeObservation: (_, listener) => {
              listener({ kind: "storage-failed", code: "unavailable" });
              return () => undefined;
            },
          }}
          periods={[]}
          day={day}
          onDone={() => undefined}
        />
      </DrawerContent>
    </Drawer>,
  );

  expect(
    await screen.findByText("Bloom could not open its storage"),
  ).toBeDefined();
});
