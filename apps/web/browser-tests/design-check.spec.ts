import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Browser, expect, test } from "@playwright/test";
import { checkDesign } from "./design-check.ts";

function framesFolder() {
  const dir = test.info().outputPath("frames");
  mkdirSync(dir, { recursive: true });
  return dir;
}

function checkFrames(browser: Browser, frames: Record<string, string>) {
  const dir = framesFolder();
  for (const [name, markup] of Object.entries(frames))
    writeFileSync(
      join(dir, `${name}.dc.html`),
      `<!doctype html><html lang="en"><head><title>Synthetic</title><script src="./support.js"></script></head>
<body><x-dc><helmet><style>body{margin:0}</style></helmet>
<div style="width:402px;height:874px;position:relative;overflow:hidden;background:#fff;color:#2e1a22;font:16px/24px sans-serif">${markup}</div>
</x-dc></body></html>`,
    );
  return checkDesign([dir], browser);
}

const check = (browser: Browser, markup: string) =>
  checkFrames(browser, { "A-Today": markup });

const sound = `<h1>Today</h1>
<button type="button" style="width:200px;height:44px;border:0;border-radius:999px;background:#c92f60;color:#fff">Log a period</button>`;

test("a sound frame passes with one 402x874 screenshot", async ({
  browser,
}) => {
  const { status, stdout } = await check(browser, sound);
  const screenshot = test.info().outputPath("frames/screenshots/A-Today.png");
  const png = readFileSync(screenshot);

  expect(stdout).toBe(`A-Today: ${screenshot}`);
  expect(status).toBe(0);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([402, 874]);
});

const problems = {
  "text cut off by its container": {
    markup: `<p style="width:90px;overflow:hidden;white-space:nowrap">Your next period may start soon</p>`,
    line: '<p> "Your next period may start soon" is cut off by <p>',
  },
  "text cut off at the bottom of a short container": {
    markup: `<div style="width:120px;height:30px;overflow:hidden"><p style="margin:0">Your next period may start soon</p></div>`,
    line: '<p> "Your next period may start soon" is cut off by <div>',
  },
  "a label wider than its button": {
    markup: `<button type="button" style="width:90px;height:44px;padding:0;display:flex"><span style="white-space:nowrap">Sign in with Google</span></button>`,
    line: '<span> "Sign in with Google" runs past its box <button>',
  },
  "text past the side of the frame": {
    markup: `<p style="position:absolute;left:350px;white-space:nowrap">Period day 3</p>`,
    line: '<p> "Period day 3" runs past the frame',
  },
  "a small button": {
    markup: `<button type="button" style="width:60px;height:43px">Edit</button>`,
    line: '<button> "Edit" is 60x43 CSS px, under 44x44',
  },
  "a small link": {
    markup: `<a href="#" style="display:block;width:40px;height:44px;color:#222">Day</a>`,
    line: '<a> "Day" is 40x44 CSS px, under 44x44',
  },
  "text below AA contrast": {
    markup: `<p style="color:#999">Expected</p>`,
    line: '<p> "Expected" has contrast 2.84:1, under 4.5:1',
  },
  "a template only the canvas can fill": {
    markup: `<p>{{ title }}</p>`,
    line: "uses {{ }} templates, which only the canvas fills; write the values out",
  },
};

test("each failing case is reported under its own frame, naming the element", async ({
  browser,
}) => {
  const cases = Object.entries(problems)
    .map(([name, problem]) => ({ ...problem, frame: `A-${name}` }))
    .sort((a, b) => (a.frame < b.frame ? -1 : 1));
  const { status, stdout, stderr } = await checkFrames(
    browser,
    Object.fromEntries(
      cases.map(({ frame, markup }) => [frame, sound + markup]),
    ),
  );

  expect(stderr?.split("\n")).toEqual(
    cases.map(({ frame, line }) => `${frame}: ${line}`),
  );
  expect(
    stdout?.split("\n").filter((line) => !line.startsWith("  note: ")),
  ).toEqual(
    cases.map(
      ({ frame }) =>
        `${frame}: ${test.info().outputPath(`frames/screenshots/${frame}.png`)}`,
    ),
  );
  expect(status).toBe(1);
});

test("content below the fold is a note", async ({ browser }) => {
  const { status, stdout } = await check(
    browser,
    `${sound}<p style="margin-top:900px">Delete all data</p>`,
  );

  expect(stdout).toContain(
    'note: below the fold or scrolled out: <p> "Delete all data"',
  );
  expect(status).toBe(0);
});

const stateIcon =
  "width:52px;height:52px;border-radius:26px;box-shadow:0 4px 14px rgba(150,50,90,.18)";

test("each distinct value without a token is one note", async ({ browser }) => {
  const { status, stdout } = await check(
    browser,
    `${sound}<div style="${stateIcon}">1</div><div style="${stateIcon}">2</div>
<p style="color:#123456;border-radius:7px">Day 3</p>
<p style="border-bottom:1px solid #123456;border-radius:7px 7px 0 0">Day 4</p>
<div style="position:absolute;left:20px;top:600px;width:90px;height:40px;background:linear-gradient(rgba(1,2,3,.5),#fff)"></div>`,
  );

  expect(stdout?.split("\n").slice(1)).toEqual([
    '  note: no token for shadow rgba(150, 50, 90, 0.18) 0px 4px 14px 0px: <div> "1"',
    '  note: no token for color rgb(18, 52, 86): <p> "Day 3"',
    '  note: no token for radius 7px: <p> "Day 3"',
    "  note: no token for color rgba(1, 2, 3, 0.5): <div> 90x40 at 20,600",
  ]);
  expect(status).toBe(0);
});

test("values the app can draw with tokens get no note", async ({ browser }) => {
  const { status, stdout } = await check(
    browser,
    `${sound}<p style="color:rgb(46,26,34);background:rgba(46,26,34,.04)">Day 3</p>
<div style="border-radius:0;box-shadow:none;background:transparent;border:1px solid rgba(243,220,227,.5)">Day 4</div>
<div style="width:52px;height:52px;border-radius:26px;box-shadow:0 2px 8px rgba(150,50,90,.12)"></div>
<div style="width:52px;height:52px;border-radius:50%;box-shadow:0 10px 30px rgba(120,40,70,.16),0 1px 3px rgba(120,40,70,.08)"></div>
<div style="width:90px;height:40px;border-radius:50%"></div>
<div style="width:52px;height:52px;border-radius:26px;transform:rotate(45deg)"></div>
<div style="width:90px;height:34px;border-radius:17px 0 0 17px"></div>
<div style="height:90px;border-radius:28px 28px 0 0"></div>
<div style="display:none;color:#123456;border-radius:7px">Hidden</div>`,
  );

  expect(stdout).toBe(
    `A-Today: ${test.info().outputPath("frames/screenshots/A-Today.png")}`,
  );
  expect(status).toBe(0);
});

test("a one-color svg is checked and a multi-color svg is artwork", async ({
  browser,
}) => {
  const { stdout } = await check(
    browser,
    `${sound}<svg width="48" height="48" fill="none"><circle cx="24" cy="24" r="20" fill="#ff8800"/><path d="M9 9h9v9z" stroke="#0088ff"/></svg>
<svg aria-label="Offline" width="24" height="24" fill="none" stroke="#123456"><path d="M9 9h9v9z"/><line x1="1" x2="9" y1="1" y2="9" fill="#000"/></svg>
<svg width="24" height="24" fill="none" stroke="currentColor"><path d="M9 9h9v9z"/></svg>
<svg aria-label="Clipped" width="24" height="24"><clipPath id="clip"><path d="M0 0h24v24z" fill="#fff"/></clipPath><path clip-path="url(#clip)" d="M9 9h9v9z" fill="#654321"/></svg>
<svg aria-label="Masked" width="24" height="24"><mask id="mask"><path d="M0 0h24v24z" fill="#fff"/></mask><path mask="url(#mask)" d="M9 9h9v9z" fill="#563412"/></svg>`,
  );

  expect(stdout?.split("\n").slice(1)).toEqual([
    '  note: no token for color rgb(18, 52, 86): <svg> "Offline"',
    '  note: no token for color rgb(101, 67, 33): <svg> "Clipped"',
    '  note: no token for color rgb(86, 52, 18): <svg> "Masked"',
  ]);
});

test("no script in a frame runs and only fonts and uploads are requested", async ({
  browser,
}) => {
  const requested: string[] = [];
  browser.once("context", (context) => {
    context.on("requestfinished", (request) => requested.push(request.url()));
  });
  const small = `document.querySelector("button").style.width = "9px"`;
  const { status, stdout } = await check(
    browser,
    `${sound}<script>${small}</script>
<img alt="" src="missing.png" onerror='${small}'>
<svg width="1" height="1" onload='${small}'></svg>
<img alt="" src="/_blob/1" width="48" height="48" onload='${small}'>
<iframe title="x" srcdoc='<script>parent.${small}</script>'></iframe>
<img alt="" src="https://example.com/x.png">`,
  );

  expect(stdout).toContain("note: did not load https://example.com/x.png");
  expect(status).toBe(0);
  expect(requested).toEqual([
    "http://frame.invalid/",
    "http://frame.invalid/_blob/1",
  ]);
});

test("a folder without frames fails", async ({ browser }) => {
  const dir = framesFolder();
  const { status, stderr } = await checkDesign([dir], browser);

  expect(stderr).toBe(`No .dc.html frame in ${dir}`);
  expect(status).toBe(1);
});
