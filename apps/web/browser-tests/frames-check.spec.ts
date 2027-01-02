import { mkdirSync, readFileSync } from "node:fs";
import {
  type Browser,
  type BrowserContext,
  expect,
  type Page,
  test,
} from "@playwright/test";
import type { Frame } from "../../../scripts/lib/frames.ts";
import { capture, checkFrames, showApp } from "./frames-check.ts";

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

const prepared = (
  browser: Browser,
  prepare: (context: BrowserContext) => unknown,
) =>
  app({
    newContext: async (options) => {
      const context = await browser.newContext(options);
      await prepare(context);
      return context;
    },
  } as Browser);

const holdingBack = (
  browser: Browser,
  url: string,
  until: (page: Page) => Promise<void>,
) =>
  prepared(browser, (context) =>
    context.on("page", (page) => {
      void page.route(url, async (route) => {
        await until(page);
        await route.fallback();
      });
    }),
  );

const openedOnRequest = (browser: Browser, url: string) =>
  prepared(browser, (context) =>
    context.on("page", (page) => {
      const goto = page.goto.bind(page);
      page.goto = async (address, options) => {
        if (address !== signIn.url) return goto(address, options);
        const [response] = await Promise.all([
          goto(address, options),
          page.waitForRequest(url),
        ]);
        return response;
      };
    }),
  ).browser;

const deliverTabMessagesLate = () => {
  window.BroadcastChannel = class extends BroadcastChannel {
    constructor(name: string) {
      super(name);
      const late = new WeakSet<Event>();
      this.addEventListener("message", (event) => {
        if (late.has(event)) return;
        event.stopImmediatePropagation();
        const again = new MessageEvent("message", {
          data: event.data as unknown,
        });
        late.add(again);
        let frames = 15;
        const wait = () => {
          frames -= 1;
          if (frames) requestAnimationFrame(wait);
          else this.dispatchEvent(again);
        };
        wait();
      });
    }
  };
};

const showing = (title: string) => (page: Page) =>
  page.getByRole("heading", { level: 1, name: title }).waitFor();

const longAfterShowing = (title: string) => async (page: Page) => {
  await showing(title)(page);
  await page.evaluate(async () => {
    for (let frame = 0; frame < 15; frame += 1)
      await new Promise(requestAnimationFrame);
  });
};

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
      steps: [
        "Friday, December 4",
        "Friday, December 4",
        "Record period",
        "Monday, December 7",
      ].map((name) => ({ kind: "tap", name })),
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
          steps: [
            ...[
              "Saturday, December 5",
              "Saturday, December 5",
              "Light",
              "Noticed",
            ].map((name) => ({ kind: "tap", name }) as const),
            { kind: "wait 1 second" },
          ],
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

test("the Data can keep the account opening, inside the first second until the Action waits", async ({
  browser,
}) => {
  const visibleWords = await Promise.all(
    [[], [{ kind: "wait 1 second" } as const]].map((steps) =>
      showApp(
        app(browser),
        {
          ...signIn,
          account: "open",
          data: { periods: [], failsSave: false, stallsOpening: true },
          steps,
        },
        async (page) => {
          await expect(page.getByRole("status")).toHaveText("Opening Bloom");
          await page.evaluate(
            () =>
              new Promise((next) => {
                window.appActivity.setTimeout(next, 1_100);
              }),
          );
          return page
            .getByText("Opening Bloom")
            .and(page.locator("[aria-hidden=true]"))
            .count();
        },
      ),
    ),
  );

  expect(visibleWords).toEqual([0, 1]);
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

test("a session answer that arrives after the account opened is shown", async ({
  browser,
}) => {
  const offers = await showApp(
    holdingBack(browser, "**/api/session/status", longAfterShowing("Settings")),
    { ...signIn, account: "open", session: "signed-out", url: "/settings" },
    (page) => page.getByRole("button", { name: /^Sign in again/ }).count(),
  );

  expect(offers).toBe(1);
});

test("a period recorded in another tab shows behind the open sheet", async ({
  browser,
}) => {
  const shown = await showApp(
    prepared(browser, (context) =>
      context.addInitScript(deliverTabMessagesLate),
    ),
    {
      ...signIn,
      account: "open",
      data: {
        periods: [],
        today: "2026-12-22",
        failsSave: false,
        recordedElsewhere: "2026-12-19",
      },
      steps: [{ kind: "tap", name: "Record period" }],
    },
    async (page) => {
      await expect(page.locator("h1")).toHaveText(
        "Your period started December 19",
      );
      return page.getByRole("dialog").count();
    },
  );

  expect(shown).toBe(1);
});

test("a font that arrives after the app rendered is loaded", async ({
  browser,
}) => {
  const loaded = await showApp(
    holdingBack(browser, "**/*.woff2", showing("Welcome to Bloom")),
    signIn,
    (page) =>
      page.evaluate(() =>
        [...document.fonts].some(
          ({ family, status }) => family === "Nunito" && status === "loaded",
        ),
      ),
  );

  expect(loaded).toBe(true);
});

test("a sheet just opened is captured as it looks once its animations finish", async ({
  browser,
}) => {
  const [captured, finished] = await showApp(
    app(browser),
    {
      ...signIn,
      account: "open",
      data: { periods: [], today: "2026-12-22", failsSave: false },
      steps: [{ kind: "tap", name: "Record period" }],
    },
    async (page) => {
      await expect(page.getByRole("dialog")).toBeVisible();
      const first = await capture(page);
      await page.evaluate(() =>
        Promise.all(document.getAnimations().map(({ finished }) => finished)),
      );
      return [first, await capture(page)];
    },
  );

  expect(captured.equals(finished)).toBe(true);
});

const neverReady: [string, string, RegExp][] = [
  [
    "an app that never becomes ready",
    "**/api/session/status",
    /^1·A-Sign-in: .*not ready within 500 ms.*\/api\/session\/status/,
  ],
  [
    "an app whose font never arrives",
    "**/*.woff2",
    /^1·A-Sign-in: .*not ready within 500 ms.*the fonts/,
  ],
];
for (const [name, url, problem] of neverReady)
  test(`${name} fails its frame by name`, async ({ browser }) => {
    const never = () => new Promise<void>(() => undefined);
    const outcome = await checkFrames(
      [{ ...signIn, account: "open" }],
      {
        ...holdingBack(openedOnRequest(browser, url), url, never),
        readyWithin: 500,
      },
      test.info().outputDir,
    );

    expect(outcome).toMatchObject({ status: 1, stdout: "" });
    expect(outcome.stderr).toMatch(problem);
  });
