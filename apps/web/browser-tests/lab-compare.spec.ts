import { type Browser, expect, test } from "@playwright/test";
import { compareLab } from "./lab-compare.ts";
import { labShowing, saved, sizeOf } from "./lab-harness.ts";

const frame = "2·A-Today";
const screen = ({
  color = "#a03060",
  gap = 16,
  copy = "Day 3",
  below = "Later",
}) =>
  `<h1 style="padding-top:80px">Today</h1><p style="margin-top:${String(gap)}px;color:${color}">${copy}</p><button type="button">Log a period</button><p style="margin-top:900px">${below}</p>`;

const drawer = (copy: string, height = "calc(100dvh - 60px)") =>
  `<div style="position:fixed;inset:60px 0 0"><div style="height:${height};overflow-y:auto"><p>Notes</p><p style="margin-top:1200px">${copy}</p></div></div>`;

const compare = (browser: Browser, approved: string, built: string) =>
  compareLab(browser, [frame], {
    approved: labShowing(browser, { A: { [frame]: approved } }),
    built: labShowing(browser, { A: { [frame]: built } }),
  });

test("a screen that renders like its approval prints match and no path", async ({
  browser,
}) => {
  expect(await compare(browser, screen({}), screen({}))).toEqual({
    status: 0,
    stdout: `${frame}: match`,
  });
});

const changes = {
  "a slightly different color": { color: "#a83060" },
  "2 px more space": { gap: 18 },
  "one other character": { copy: "Day 4" },
  "copy below the first screenful": { below: "Late" },
};

test("copy that a drawer scrolls out of view fails", async ({ browser }) => {
  expect(await compare(browser, drawer("Later"), drawer("Late"))).toEqual({
    status: 1,
    stdout: `${frame}: ${saved("compared/A-Today.png")}`,
  });
});

test("a scroll area that cannot be shown whole is noted", async ({
  browser,
}) => {
  const { stdout } = await compare(
    browser,
    drawer("Later", "300px"),
    drawer("Later", "300px"),
  );

  expect(stdout).toMatch(/approved: \d+ px .* not compared/);
  expect(stdout).toMatch(/built: \d+ px .* not compared/);
});

for (const [name, change] of Object.entries(changes))
  test(`${name} fails and prints one side-by-side crop`, async ({
    browser,
  }) => {
    const { status, stdout } = await compare(
      browser,
      screen({}),
      screen(change),
    );
    const file = saved("compared/A-Today.png");

    expect(stdout).toBe(`${frame}: ${file}`);
    expect(status).toBe(1);
    const [width = 0, height = 0] = sizeOf(file);
    expect(width).toBeGreaterThan(2 * 48 + 12);
    expect(width).toBeLessThanOrEqual(2 * 402 + 12);
    expect(height).toBeLessThan(1100);
  });
