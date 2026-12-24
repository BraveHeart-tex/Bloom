import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Browser, expect, test } from "@playwright/test";
import { checkDesign } from "./design-check.ts";

function framesFolder() {
  const dir = test.info().outputPath("frames");
  mkdirSync(dir, { recursive: true });
  return dir;
}

function check(browser: Browser, markup: string) {
  const dir = framesFolder();
  writeFileSync(
    join(dir, "A-Today.dc.html"),
    `<!doctype html><html lang="en"><head><title>Synthetic</title><script src="./support.js"></script></head>
<body><x-dc><helmet><style>body{margin:0}</style></helmet>
<div style="width:402px;height:874px;position:relative;overflow:hidden;background:#fff;color:#222;font:16px/24px sans-serif">${markup}</div>
</x-dc></body></html>`,
  );
  return checkDesign([dir], browser);
}

const sound = `<h1>Today</h1>
<button type="button" style="width:200px;height:44px">Log a period</button>`;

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
    line: 'A-Today: <p> "Your next period may start soon" is cut off by <p>',
  },
  "text cut off at the bottom of a short container": {
    markup: `<div style="width:120px;height:30px;overflow:hidden"><p style="margin:0">Your next period may start soon</p></div>`,
    line: 'A-Today: <p> "Your next period may start soon" is cut off by <div>',
  },
  "a label wider than its button": {
    markup: `<button type="button" style="width:90px;height:44px;padding:0;display:flex"><span style="white-space:nowrap">Sign in with Google</span></button>`,
    line: 'A-Today: <span> "Sign in with Google" runs past its box <button>',
  },
  "text past the side of the frame": {
    markup: `<p style="position:absolute;left:350px;white-space:nowrap">Period day 3</p>`,
    line: 'A-Today: <p> "Period day 3" runs past the frame',
  },
  "a small button": {
    markup: `<button type="button" style="width:60px;height:43px">Edit</button>`,
    line: 'A-Today: <button> "Edit" is 60x43 CSS px, under 44x44',
  },
  "a small link": {
    markup: `<a href="#" style="display:block;width:40px;height:44px;color:#222">Day</a>`,
    line: 'A-Today: <a> "Day" is 40x44 CSS px, under 44x44',
  },
  "text below AA contrast": {
    markup: `<p style="color:#999">Expected</p>`,
    line: 'A-Today: <p> "Expected" has contrast 2.84:1, under 4.5:1',
  },
  "a template only the canvas can fill": {
    markup: `<p>{{ title }}</p>`,
    line: "A-Today: uses {{ }} templates, which only the canvas fills; write the values out",
  },
};

for (const [name, { markup, line }] of Object.entries(problems))
  test(`${name} fails, naming the frame and element`, async ({ browser }) => {
    const { status, stdout, stderr } = await check(browser, sound + markup);

    expect(stderr).toBe(line);
    expect(stdout).toContain("A-Today.png");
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
