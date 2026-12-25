import { screen } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { expect, test } from "vitest";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { renderComponent } from "./render-component.ts";

function Toggle() {
  const [open, setOpen] = useState(false);
  return (
    <button
      aria-expanded={open}
      onClick={() => {
        setOpen(!open);
      }}
    >
      Details
    </button>
  );
}

test("the axe check fails on an unnamed button and names the rule", async () => {
  const { expectAccessible } = renderComponent(<button />);
  await expect(expectAccessible()).rejects.toThrow(/button-name/);
});

test("the axe check fails on an unnamed button inside an open sheet, but not on the sheet itself", async () => {
  const openSheet = (children?: ReactNode) =>
    renderComponent(
      <Drawer open>
        <DrawerContent>
          <DrawerTitle>Sheet</DrawerTitle>
          {children}
        </DrawerContent>
      </Drawer>,
    );
  const named = openSheet();
  expect(screen.getByRole("dialog", { name: "Sheet" })).toBeDefined();
  await named.expectAccessible();

  const { expectAccessible } = openSheet(<button />);
  await expect(expectAccessible()).rejects.toThrow(/button-name/);
});

test("the returned user drives a component by keyboard", async () => {
  const { user } = renderComponent(<Toggle />);
  await user.tab();
  await user.keyboard("{Enter}");
  expect(
    await screen.findByRole("button", { name: "Details", expanded: true }),
  ).toBeDefined();
});

test("each test starts with an empty document", () => {
  expect(document.body.childElementCount).toBe(0);
});
