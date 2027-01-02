import { type Browser, expect, test } from "@playwright/test";
import { checkLab } from "./lab-check.ts";
import {
  type Frames,
  labOf,
  labShowing,
  saved,
  sizeOf,
} from "./lab-harness.ts";

const check = (browser: Browser, frames: Frames, ...options: string[]) =>
  checkLab(["2", ...options], labShowing(browser, frames));

const at = (left: number, top: number, style = "") =>
  `style="position:absolute;left:${String(left)}px;top:${String(top)}px;${style}"`;
const sound = `<p style="height:48px">Today</p><button type="button" class="rounded-full bg-primary text-primary-foreground shadow-control" style="width:200px;height:44px">Log a period</button>`;
const frame = "2·A-Today";

const withoutNotes = (stdout = "") =>
  stdout.split("\n").filter((line) => !line.startsWith("  note: "));

const problems = {
  "cut-off text": {
    markup: `<p style="width:90px;overflow:hidden;white-space:nowrap">Your next period may start soon</p>`,
    line: '<p> "Your next period may start soon" is cut off by <p>',
  },
  "a small target": {
    markup: `<input aria-label="Name" style="display:block;width:200px;height:30px">`,
    line: "touch target 200x30 CSS px, under 44x44: <input aria-label=",
  },
  "low contrast": {
    markup: `<p style="background:#fff;color:#999">Expected</p>`,
    line: '<p> "Expected" has contrast 2.84:1, under 4.5:1',
  },
  "text over other text": {
    markup: `<p ${at(20, 300)}>Day 3</p><p ${at(30, 304)}>Fertile</p>`,
    line: '<p> "Day 3" overlaps <p> "Fertile"',
  },
  "a card over text": {
    markup: `<p ${at(20, 300)}>Day 3</p><div ${at(0, 290, "width:200px;height:60px;background:#fff")}></div>`,
    line: '<p> "Day 3" is covered by <div> 200x60 at 0,290',
  },
  "a card over an icon button": {
    markup: `<button type="button" aria-label="Settings" ${at(20, 300, "width:44px;height:44px")}><svg width="24" height="24"></svg></button><div ${at(0, 290, "width:200px;height:64px;background:#fff")}></div>`,
    line: '<button> "Settings" is covered by <div> 200x64 at 0,290',
  },
  "a clipped layer over text": {
    markup: `<p ${at(20, 300)}>12</p><div aria-hidden="true" ${at(0, 290, "width:200px;height:60px;background:#fff;clip-path:circle(30px at 30px 20px)")}></div>`,
    line: '<p> "12" is covered by <div> 200x60 at 0,290',
  },
  "a button over another button": {
    markup: `<button type="button" ${at(20, 300, "width:90px;height:44px")}>Save</button><button type="button" ${at(90, 330, "width:90px;height:44px")}>Undo</button>`,
    line: '<button> "Save" overlaps <button> "Undo"',
  },
  "an icon over text": {
    markup: `<p ${at(20, 300)}>Day 3</p><svg ${at(40, 300)} width="24" height="24"><path fill="none" d="M9 9h9v9z"/></svg>`,
    line: '<p> "Day 3" overlaps <svg> 24x24 at 40,300',
  },
};

test("each failing case is reported under its own frame, without an image path", async ({
  browser,
}) => {
  const cases = Object.entries(problems).map(([name, problem]) => ({
    ...problem,
    frame: `2·A-${name}`,
  }));
  const { status, stdout, stderr } = await check(browser, {
    A: Object.fromEntries(
      cases.map(({ frame, markup }) => [frame, sound + markup]),
    ),
  });

  expect(stderr?.split("\n")).toEqual(
    cases.map(({ frame, line }) =>
      expect.stringContaining(`${frame}: ${line}`),
    ),
  );
  expect(withoutNotes(stdout)).toEqual(
    cases.map(({ frame }) => `${frame}: failed`),
  );
  expect(stdout).not.toContain(".png");
  expect(status).toBe(1);
});

test("a floating layer, a filled background, a touching neighbor, a covering tap area and the day marker are no overlap", async ({
  browser,
}) => {
  const { stderr } = await check(browser, {
    A: {
      [frame]: `${sound}<p ${at(20, 800)}>Scrolls under the bar</p>
<nav style="position:fixed;left:0;right:0;top:780px;background:#fff"><a href="#" style="display:block;height:60px">Calendar</a></nav>
<span ${at(20, 300, "width:40px;height:40px;border-radius:50%;background:#fff")}></span><b ${at(28, 304)}>12</b>
<div style="position:fixed;left:0;right:0;top:590px;transform:translateY(0);will-change:transform"><div style="display:grid;grid-template-columns:repeat(7,1fr);margin:0 16px">${[28, 29, 30, 31].map((day) => `<button type="button" style="position:relative;height:44px">${day === 31 ? `<span style="position:absolute;inset:2px 0;background:#fcd"></span>` : ""}<span style="position:relative">${String(day)}</span></button>`).join("")}</div></div>
<p ${at(20, 400)}>Open the day</p><button type="button" aria-label="Open" ${at(0, 390, "width:200px;height:60px")}></button>
<p ${at(20, 500)}>12</p><div data-marker aria-hidden="true" ${at(0, 490, "width:200px;height:60px;background:#222;color:#fff;clip-path:circle(20px at 30px 20px)")}><span style="position:absolute;left:20px;top:10px">12</span></div>`,
    },
  });

  expect(stderr).toBe("");
});

test("a color, shadow and radius without a token are notes", async ({
  browser,
}) => {
  const { status, stdout } = await check(browser, {
    A: {
      [frame]: `${sound}<p style="color:#123456;border-radius:7px;box-shadow:0 4px 14px rgba(150,50,90,.18)">Day 3</p>`,
    },
  });

  expect(stdout?.split("\n").slice(1)).toEqual([
    `${frame}: passed`,
    '  note: no token for shadow rgba(150, 50, 90, 0.18) 0px 4px 14px 0px: <p> "Day 3"',
    '  note: no token for color rgb(18, 52, 86): <p> "Day 3"',
    '  note: no token for radius 7px: <p> "Day 3"',
  ]);
  expect(status).toBe(0);
});

test("the first passing run prints only one half-size sheet per direction", async ({
  browser,
}) => {
  const frames = (b: string) => ({
    A: { "2·A-Today": sound, "2·A-Calendar": sound },
    B: { "2·B-Today": b },
  });

  const failing = await check(
    browser,
    frames(`<p style="background:#fff;color:#999">Expected</p>`),
  );
  expect(failing.stdout).not.toContain(".png");

  expect(await check(browser, frames(sound))).toMatchObject({
    status: 0,
    stdout: [
      `Direction A “Name A”: ${saved("direction-A.png")}`,
      "2·A-Today: passed",
      "2·A-Calendar: passed",
      `Direction B “Name B”: ${saved("direction-B.png")}`,
      "2·B-Today: passed",
    ].join("\n"),
  });
  expect(sizeOf(saved("direction-A.png"))).toEqual([438, 481]);
  expect(sizeOf(saved("direction-B.png"))).toEqual([225, 481]);
});

test("a later run prints a full-size crop of the change, and unchanged for every other frame", async ({
  browser,
}) => {
  const showing = (day: string) =>
    check(browser, {
      A: {
        "2·A-Today": `${sound}<p ${at(100, 300)}>${day}</p>`,
        "2·A-Calendar": sound,
      },
    });
  await showing("Day 3");

  const changed = await showing("Day 4");
  expect(changed.stdout).toBe(
    `2·A-Today: ${saved("changed/A-Today.png")}\n2·A-Calendar: unchanged`,
  );
  const [width = 0, height = 0] = sizeOf(saved("changed/A-Today.png"));
  expect(width).toBeGreaterThan(48);
  expect(width).toBeLessThan(80);
  expect(height).toBeGreaterThan(48);
  expect(height).toBeLessThan(80);

  const again = await showing("Day 4");
  expect(again.stdout).toBe("2·A-Today: unchanged\n2·A-Calendar: unchanged");
});

test("the production screens pass, and render the same pixels twice", async ({
  browser,
}) => {
  const run = () => checkLab(["428"], labOf(browser));
  expect(await run()).toMatchObject({ status: 0, stderr: "" });
  const { stdout } = await run();
  expect(stdout).toContain("428·A-Today-recorded: unchanged");
  expect(stdout).toContain("428·A-Calendar-logged: unchanged");
});

test("--zoom captures one named element at the phone's full resolution", async ({
  browser,
}) => {
  const frames = { A: { [frame]: sound } };
  const { stdout } = await check(
    browser,
    frames,
    "--zoom",
    "A-Today",
    "button",
  );
  const file = saved("zoom/A-Today-button.png");

  expect(stdout).toBe(`${frame}: ${file}`);
  expect(sizeOf(file)).toEqual([600, 132]);
  await expect(
    check(browser, frames, "--zoom", "A-Today", "p, button"),
  ).rejects.toThrow("matches 2 elements in 2·A-Today, not one");
});
