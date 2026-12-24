import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { App } from "./app.tsx";
import { renderComponent } from "./test-support/render-component.ts";

test("App names the product in its heading and passes the axe check", async () => {
  const { expectAccessible } = renderComponent(<App />);
  expect(screen.getByRole("heading", { name: "Bloom" })).toBeDefined();
  await expectAccessible();
});
