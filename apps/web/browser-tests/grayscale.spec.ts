import { expect } from "@playwright/test";
import { test } from "./journey.ts";

const states = {
  red: "background: rgb(200 40 90)",
  green: "background: rgb(20 120 100)",
  hatched:
    "background: repeating-linear-gradient(45deg, rgb(200 40 90) 0 2px, white 2px 8px); border: 2px dashed rgb(200 40 90)",
  shifted: "background: rgb(200 40 90); margin: 0.4px 0 0 0.4px",
};

test("states that differ only in hue look the same in grayscale, and a pattern tells them apart, under the app's CSP", async ({
  page,
  expectDistinctInGrayscale,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Welcome to Bloom" }),
  ).toBeVisible();
  await page.getByRole("main").evaluate((main, styles) => {
    for (const [name, style] of Object.entries(styles)) {
      const box = document.createElement("div");
      box.dataset.testid = name;
      box.style.cssText = `box-sizing: border-box; width: 44px; height: 44px; ${style}`;
      main.append(box);
    }
  }, states);
  const [red, green, hatched, shifted] = [
    page.getByTestId("red"),
    page.getByTestId("green"),
    page.getByTestId("hatched"),
    page.getByTestId("shifted"),
  ];

  await expectDistinctInGrayscale({ red, hatched });
  await expect(
    expectDistinctInGrayscale({ red, green, hatched, shifted }),
  ).rejects.toThrow(/red and green[^]*red and shifted[^]*green and shifted/);
});
