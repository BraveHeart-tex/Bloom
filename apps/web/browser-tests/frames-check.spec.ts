import { mkdirSync, readFileSync } from "node:fs";
import { type Browser, expect, type Page, test } from "@playwright/test";
import type { Frame } from "../../../scripts/lib/frames.ts";
import { checkFrames, showApp } from "./frames-check.ts";

const signIn: Frame = {
  id: "1·A-Sign-in",
  stem: "A-Sign-in",
  html: `<!doctype html><html lang="en"><title>Synthetic</title><body style="margin:0;background:#00f"></body></html>`,
  account: "none",
  session: "signed-out",
  connection: "online",
  url: "/",
  data: { periods: [], failsSave: false },
  steps: [],
};

const app = (browser: Browser) => ({
  browser,
  baseURL: test.info().project.use.baseURL ?? "",
});

const heading = (page: Page) =>
  page.getByRole("heading", { level: 1 }).textContent();

function colorsAt(
  page: Page,
  file: string,
  points: readonly (readonly [number, number])[],
) {
  return page.evaluate(
    async ({ source, at }) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");
      context?.drawImage(image, 0, 0);
      return at.map(([x, y]) =>
        [...(context?.getImageData(x, y, 1, 1).data ?? [])].slice(0, 3),
      );
    },
    {
      source: `data:image/png;base64,${readFileSync(file).toString("base64")}`,
      at: points,
    },
  );
}

test("a frame's sheet shows the frame beside the app in its state", async ({
  browser,
  page,
}) => {
  const folder = test.info().outputPath("sheets");
  mkdirSync(folder);
  const sheet = `${folder}/A-Sign-in.png`;

  const [outcome, blush] = await Promise.all([
    checkFrames([signIn], app(browser), folder),
    showApp(app(browser), signIn, async (shown) => {
      const path = test.info().outputPath("app.png");
      await shown.screenshot({ path });
      return colorsAt(page, path, [[10, 300]]);
    }),
  ]);
  expect(outcome).toEqual({
    status: 0,
    stdout: `1·A-Sign-in: ${sheet}`,
    stderr: "",
  });
  const [frame, built] = await colorsAt(page, sheet, [
    [24 + 10, 64 + 300],
    [24 + 402 + 24 + 10, 64 + 300],
  ]);
  expect(frame).toEqual([0, 0, 255]);
  expect([built]).toEqual(blush);
  expect(built).not.toEqual([136, 136, 136]);
});

const signInTap = { kind: "tap", name: "Continue with Google" } as const;
const actions: [string, Partial<Frame>, string][] = [
  [
    "go offline and tap a named control",
    { steps: [{ kind: "go offline" }, signInTap] },
    "You need internet to sign in",
  ],
  [
    "go online and tap a control that leaves the page",
    { connection: "offline", steps: [{ kind: "go online" }, signInTap] },
    "Choose an account",
  ],
];
for (const [name, state, title] of actions)
  test(`the Action steps ${name}`, async ({ browser }) => {
    expect(await showApp(app(browser), { ...signIn, ...state }, heading)).toBe(
      title,
    );
  });

test("the Session decides whether Settings offers to sign in again", async ({
  browser,
}) => {
  const offers = await Promise.all(
    (["signed-in", "signed-out"] as const).map((session) =>
      showApp(
        app(browser),
        { ...signIn, account: "open", session, url: "/settings" },
        async (page) => [
          await heading(page),
          await page.getByRole("button", { name: /^Sign in again/ }).count(),
        ],
      ),
    ),
  );

  expect(offers).toEqual([
    ["Settings", 0],
    ["Settings", 1],
  ]);
});

test("the installed app's insets reach the layout", async ({ browser }) => {
  const insets = await showApp(app(browser), signIn, (page) =>
    page.evaluate(() => {
      const { style } = document.documentElement;
      return ["--inset-top", "--inset-bottom"].map((name) =>
        style.getPropertyValue(name),
      );
    }),
  );

  expect(insets).toEqual(["62px", "34px"]);
});

const states: [string, Partial<Frame>, string][] = [
  [
    "an account whose access ends",
    { account: "open", session: "revoked" },
    "Your access has ended",
  ],
  ["a revoked account", { account: "revoked" }, "Your access has ended"],
  [
    "an account opened offline",
    { account: "open", connection: "offline" },
    "Hi, I’m Bloom",
  ],
];
for (const [name, state, title] of states)
  test(`${name} opens on "${title}"`, async ({ browser }) => {
    expect(await showApp(app(browser), { ...signIn, ...state }, heading)).toBe(
      title,
    );
  });

test("the Data decides the recorded periods and the date", async ({
  browser,
}) => {
  const data = {
    periods: [{ start: "2026-12-19" }],
    today: "2026-12-22",
    failsSave: false,
  };
  const seen = await showApp(
    app(browser),
    { ...signIn, account: "open", data },
    async (page) => [
      await heading(page),
      await page.getByRole("banner").textContent(),
    ],
  );

  expect(seen).toEqual([
    "Your period started December 19",
    "Tuesday, December 22",
  ]);
});

test("the Data can make every save fail", async ({ browser }) => {
  const refusal = await showApp(
    app(browser),
    {
      ...signIn,
      account: "open",
      data: { periods: [], today: "2026-12-19", failsSave: true },
      steps: ["Record period", "Save period"].map((name) => ({
        kind: "tap",
        name,
      })),
    },
    (page) => page.getByRole("alert").textContent(),
  );

  expect(refusal).toBe("!Not savedDecember 19 is still chosen. Try again.");
});

test("a tap reaches the topmost sheet, not the same name behind it", async ({
  browser,
}) => {
  const dates = await showApp(
    app(browser),
    {
      ...signIn,
      account: "open",
      url: "/calendar",
      data: { periods: [], today: "2026-12-22", failsSave: false },
      steps: ["Friday, December 4", "Record period", "Monday, December 7"].map(
        (name) => ({ kind: "tap", name }),
      ),
    },
    (page) => page.getByRole("group", { name: "Period dates" }).textContent(),
  );

  expect(dates).toBe("First dayDecember 4Last dayDecember 7");
});

test("the Data can refuse a changed period, and record one in another tab", async ({
  browser,
}) => {
  const refusals = await Promise.all(
    [{ failsSave: true }, { recordedElsewhere: "2026-12-19" }].map((extra) =>
      showApp(
        app(browser),
        {
          ...signIn,
          account: "open",
          data: {
            periods: [{ start: "2026-12-04" }],
            today: "2026-12-23",
            failsSave: false,
            ...extra,
          },
          steps: ["Add last day", "Save last day"].map((name) => ({
            kind: "tap",
            name,
          })),
        },
        (page) => page.getByRole("alert").textContent(),
      ),
    ),
  );

  expect(refusals).toEqual([
    "!Not savedDecember 23 is still chosen. Try again.",
    "!This overlaps your period that started December 19Nothing was saved. Choose a day before December 19.",
  ]);
});

test("the Data can stall a save, or fail those after one that is saved", async ({
  browser,
}) => {
  const statuses = await Promise.all(
    [{ stallsSave: true }, { failsSaveAfter: "Light" }].map((extra) =>
      showApp(
        app(browser),
        {
          ...signIn,
          account: "open",
          url: "/calendar",
          data: {
            periods: [],
            today: "2026-12-22",
            failsSave: false,
            ...extra,
          },
          steps: ["Saturday, December 5", "Light", "Noticed"].map((name) => ({
            kind: "tap",
            name,
          })),
        },
        async (page) => [
          await page.getByRole("status").textContent(),
          await page.getByRole("alert").allTextContents(),
        ],
      ),
    ),
  );

  expect(statuses).toEqual([
    ["Saving…", []],
    ["!Not saved", ["!Spotting wasn’t savedRetry"]],
  ]);
});

test("the Data can make every delete fail", async ({ browser }) => {
  const refusal = await showApp(
    app(browser),
    {
      ...signIn,
      account: "open",
      url: "/calendar",
      data: {
        periods: [{ start: "2026-12-04", end: "2026-12-08" }],
        today: "2026-12-22",
        failsSave: false,
        failsDelete: true,
      },
      steps: [
        "Saturday, December 5, period",
        "Edit",
        "Delete period",
        "Delete period",
      ].map((name) => ({ kind: "tap", name })),
    },
    (page) => page.getByRole("alert").textContent(),
  );

  expect(refusal).toBe(
    "!Not deletedDecember 4 to 8 is still recorded. Try again.",
  );
});

test("a -safari frame shows the app between Safari's bars, without insets", async ({
  browser,
}) => {
  const seen = await showApp(
    app(browser),
    { ...signIn, stem: "A-Sign-in-safari" },
    (page) =>
      page.evaluate(() => [
        window.innerHeight,
        document.documentElement.style.getPropertyValue("--inset-top"),
      ]),
  );

  expect(seen).toEqual([724, ""]);
});

test("a frame whose control is missing fails, and the others keep their sheets", async ({
  browser,
}) => {
  const folder = test.info().outputPath("sheets");
  mkdirSync(folder);
  const { status, stdout, stderr } = await checkFrames(
    [
      {
        ...signIn,
        id: "1·A-Missing",
        stem: "A-Missing",
        steps: [{ kind: "tap", name: "Sign out" }],
      },
      signIn,
    ],
    app(browser),
    folder,
  );

  expect(status).toBe(1);
  expect(stdout).toBe(`1·A-Sign-in: ${folder}/A-Sign-in.png`);
  expect(stderr).toContain("1·A-Missing: ");
});
