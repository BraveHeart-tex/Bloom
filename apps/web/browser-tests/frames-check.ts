import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import {
  type Browser,
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  webkit,
} from "@playwright/test";
import { failed, type Outcome, runCli } from "../../../scripts/lib/cli.ts";
import { type Frame, readFrames } from "../../../scripts/lib/frames.ts";
import { systemRunner } from "../../../scripts/lib/runner.ts";
import { withTurn } from "../../../scripts/test-queue.ts";
import { changeElsewhere, recordAppActivity, settle } from "./app-readiness.ts";
import { inBatches, renderFrame, viewport } from "./design-check.ts";
import { openHarness } from "./harness-page.ts";
import { holdHistory } from "./hold-history.ts";
import playwrightConfig from "./playwright.config.ts";

const usage = `Usage: pnpm frames:check <n> <dir>

Puts the built app in the state of each frame of build ticket <n> and saves the frame and the app
side by side, as one sheet per frame in a new folder outside the repository. <dir> holds the
frames' .dc.html files, saved from the canvas. Prints each frame ID with the path of its sheet:
open every sheet, because the command does not judge the difference.

Reads the state from the ticket's ## Frames table (docs/agents/design.md, State setup) and refuses
to start when a file is not the approved one or a row holds a state it cannot set up. Waits for its
turn in the local test queue, then builds the app and serves it as pnpm test:browser does. Google
and the session status are faked. The insets are those of the installed app; a -safari frame gets
no insets and only the height between Safari's status bar and toolbar.`;

const insets = { top: "62px", bottom: "34px" };
const safari = { statusBar: 54, toolbar: 96 };
const readyLimit = 5_000;
const tapTimeout = 1_500;
const googlePage = "<title>Google</title><h1>Choose an account</h1>";
const controlRoles = [
  "button",
  "link",
  "switch",
  "checkbox",
  "radio",
  "tab",
  "menuitem",
  "option",
  "textbox",
  "combobox",
] as const;

interface App {
  browser: Browser;
  baseURL: string;
  readyWithin?: number;
}

async function seedAccount(
  context: BrowserContext,
  {
    account: state,
    data: { periods, logged = [] },
  }: Pick<Frame, "account" | "data">,
) {
  if (state === "none") return "account-test-1";
  const harness = await openHarness(context);
  const accountId = await harness.evaluate(
    async ({ wanted, periods, logged }) => {
      const account = await window.localHarness.openMarkedTestAccount();
      for (const { start, end } of periods) {
        const added = await account.recordPeriodStart({ start });
        if (added.kind !== "committed")
          throw new Error(`the period from ${start}: ${added.kind}`);
        if (end === undefined) continue;
        const { id, revision: expectedRevision } = added.value;
        const ended = await account.setPeriodEnd({ id, expectedRevision, end });
        if (ended.kind !== "committed")
          throw new Error(`the period to ${end}: ${ended.kind}`);
      }
      const closed = await account.closeOnboarding();
      if (closed.kind !== "committed")
        throw new Error(`closing onboarding: ${closed.kind}`);
      const spotting = {
        field: "spotting",
        value: "spotting-noticed",
      } as const;
      const fieldsOf = {
        Calm: [{ field: "mood", value: ["calm"] }],
        "Spotting noticed": [spotting],
        "every field": [
          { field: "flow", value: "medium" },
          spotting,
          {
            field: "symptoms",
            value: { "cramps-pain": "moderate", headache: "unspecified" },
          },
          { field: "mood", value: ["calm", "irritable"] },
          { field: "energy", value: "low" },
          { field: "discharge", value: ["creamy"] },
        ],
      } as const;
      for (const { date, answers } of logged) {
        let expectedRevision: number | undefined;
        for (const answer of answers)
          for (const field of fieldsOf[answer]) {
            const saved = await account.setObservationField({
              date,
              expectedRevision,
              ...field,
            });
            if (saved.kind !== "committed")
              throw new Error(`${field.field} on ${date}: ${saved.kind}`);
            expectedRevision = saved.value.observation?.revision;
          }
      }
      account.close();
      if (wanted === "revoked") {
        const ended = await window.localHarness.revoke();
        if (ended !== "ended") throw new Error(`revoke failed: ${ended}`);
      }
      return account.accountId;
    },
    { wanted: state, periods, logged },
  );
  await harness.close();
  return accountId;
}

async function connect(
  context: BrowserContext,
  session: Frame["session"],
  accountId: string,
) {
  let online = true;
  const status =
    session === "signed-in"
      ? { state: session, accountId, email: "a@example.test" }
      : { state: session };
  await context.route("**/*", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (!pathname.startsWith("/api/"))
      return online
        ? route.continue()
        : route.fulfill({ response: await route.fetch() });
    if (!online) return route.abort("internetdisconnected");
    if (pathname === "/api/session/status")
      return route.fulfill({ json: status });
    if (pathname === "/api/auth/start")
      return route.fulfill({ contentType: "text/html", body: googlePage });
    return route.continue();
  });
  return async (wanted: boolean) => {
    online = wanted;
    await context.setOffline(!wanted);
  };
}

const refuseRecords = (methods: readonly string[]) => {
  for (const method of methods) {
    const native = Object.getOwnPropertyDescriptor(
      IDBObjectStore.prototype,
      method,
    )?.value as (...args: unknown[]) => unknown;
    Object.defineProperty(IDBObjectStore.prototype, method, {
      value(this: IDBObjectStore, ...args: unknown[]) {
        if (["periods", "dailyObservations"].includes(this.name))
          throw new DOMException(
            "refused by the frame check",
            "QuotaExceededError",
          );
        return native.apply(this, args);
      },
    });
  }
};

const stallSaves = () => {
  const native = Object.getOwnPropertyDescriptor(
    IDBObjectStore.prototype,
    "put",
  )?.value as IDBObjectStore["put"];
  IDBObjectStore.prototype.put = function (...args) {
    const request = native.apply(this, args);
    if (!["periods", "dailyObservations"].includes(this.name)) return request;
    request.addEventListener("success", (event) => {
      event.stopImmediatePropagation();
    });
    return request;
  };
};

const stallOpening = () => {
  const native = Object.getOwnPropertyDescriptor(IDBFactory.prototype, "open")
    ?.value as IDBFactory["open"];
  IDBFactory.prototype.open = function (...args) {
    const request = native.apply(this, args);
    request.addEventListener("success", (event) => {
      event.stopImmediatePropagation();
    });
    return request;
  };
};

async function pauseClock({ clock }: BrowserContext, day: string) {
  await clock.install({ time: `${day}T11:59:00` });
  await clock.pauseAt(`${day}T12:00:00`);
}

async function recordPeriod(harness: Page, start: string) {
  const kind = await harness.evaluate(async (start) => {
    const account = await window.localHarness.openAccount();
    const recorded = await account.recordPeriodStart({ start });
    account.close();
    return recorded.kind;
  }, start);
  if (kind !== "committed")
    throw new Error(`the period from ${start} in another tab: ${kind}`);
}

async function changeAndRestoreDay(harness: Page, date: string) {
  await harness.evaluate(async (value) => {
    const date = window.localHarness.parseCalendarDate(value);
    if (!date) throw new Error(`invalid day ${value}`);
    const account = await window.localHarness.openAccount();
    try {
      const read = await account.readObservation(date);
      if (read.kind !== "read" || !read.value)
        throw new Error(`no change was saved on ${date}`);
      const { energy, revision } = read.value;
      const added = await account.setObservationField({
        date,
        field: "energy",
        value: energy === "low" ? "high" : "low",
        expectedRevision: revision,
      });
      if (added.kind !== "committed")
        throw new Error(`the change on ${date} in another tab: ${added.kind}`);
      const edit = {
        date,
        field: "energy",
        expectedRevision: added.dataRevision,
      } as const;
      const restored = energy
        ? await account.setObservationField({ ...edit, value: energy })
        : await account.clearObservationField(edit);
      if (restored.kind !== "committed")
        throw new Error(`restoring ${date} in another tab: ${restored.kind}`);
    } finally {
      account.close();
    }
  }, date);
}

function control(page: Page, name: string) {
  return controlRoles
    .map((role): Locator => page.getByRole(role, { name, exact: true }))
    .reduce((all, one) => all.or(one));
}

export function capture(page: Page) {
  return page.screenshot({ animations: "disabled" });
}

export async function showApp<T>(
  { browser, baseURL, readyWithin = readyLimit }: App,
  frame: Omit<Frame, "id" | "html">,
  use: (page: Page) => Promise<T>,
): Promise<T> {
  const isSafari = frame.stem.endsWith("-safari");
  const { statusBar, toolbar } = safari;
  const context = await browser.newContext({
    ...devices["iPhone 17"],
    viewport: isSafari
      ? { ...viewport, height: viewport.height - statusBar - toolbar }
      : viewport,
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    baseURL,
  });
  try {
    const { today, failsSave, failsSaveAfter, stallsSave } = frame.data;
    const { stallsOpening, failsDelete, recordedElsewhere } = frame.data;
    await recordAppActivity(context);
    if (today) await context.clock.setFixedTime(`${today}T12:00:00`);
    const accountId = await seedAccount(context, frame);
    const setOnline = await connect(context, frame.session, accountId);
    if (failsSave) await context.addInitScript(refuseRecords, ["add", "put"]);
    if (stallsSave) await context.addInitScript(stallSaves);
    if (frame.data.stallsHistory) await context.addInitScript(holdHistory);
    if (stallsOpening) {
      await context.addInitScript(stallOpening);
      await pauseClock(context, today ?? "2026-12-22");
    }
    if (failsDelete) await context.addInitScript(refuseRecords, ["delete"]);
    if (!isSafari)
      await context.addInitScript(({ top, bottom }) => {
        document.addEventListener("DOMContentLoaded", () => {
          const { style } = document.documentElement;
          style.setProperty("--inset-top", top);
          style.setProperty("--inset-bottom", bottom);
        });
      }, insets);
    await setOnline(frame.connection === "online");
    const page = await context.newPage();
    await page.goto(frame.url, { waitUntil: "commit" });
    await settle(page, readyWithin);
    let waiting = recordedElsewhere;
    let change = frame.data.dayChangedElsewhere;
    for (const step of frame.steps) {
      if (step.kind === "tap") {
        await control(page, step.name).tap({ timeout: tapTimeout });
      } else if (step.kind === "wait 1 second") await page.clock.runFor(1_000);
      else await setOnline(step.kind === "go online");
      await settle(page, readyWithin);
      if (step.kind === "tap" && step.name === failsSaveAfter)
        await page.evaluate(refuseRecords, ["add", "put"]);
      if (change && step.kind === "tap" && step.name === change.after) {
        await expect(
          page.getByRole("button", { name: "Undo", exact: true }),
        ).toBeVisible();
        const { date } = change;
        await changeElsewhere(page, readyWithin, (harness) =>
          changeAndRestoreDay(harness, date),
        );
        change = undefined;
      }
      if (waiting && (await page.getByRole("dialog").isVisible())) {
        const start = waiting;
        await changeElsewhere(page, readyWithin, (harness) =>
          recordPeriod(harness, start),
        );
        waiting = undefined;
      }
    }
    if (change)
      throw new Error(
        `no tap on ${change.after} to change ${change.date} after`,
      );
    if (waiting) throw new Error("no sheet opened to record a period behind");
    return await use(page);
  } finally {
    await context.close();
  }
}

async function saveSheet(
  browser: Browser,
  id: string,
  images: Readonly<Record<"Frame" | "App", Buffer>>,
  path: string,
) {
  const page = await browser.newPage();
  try {
    const sheet = await page.evaluate(
      async ({ figures, width, height, statusBar }) => {
        const canvas = document.createElement("canvas");
        canvas.width = 2 * width + 72;
        canvas.height = height + 88;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("no canvas to draw the sheet on");
        context.fillStyle = "#888";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "#fff";
        context.font = "14px sans-serif";
        for (const [index, { caption, png }] of figures.entries()) {
          const image = new Image();
          image.src = `data:image/png;base64,${png}`;
          await image.decode();
          const left = 24 + index * (width + 24);
          context.fillText(caption, left, 38);
          const top = image.height < height ? statusBar : 0;
          context.drawImage(image, left, 64 + top);
        }
        return canvas.toDataURL("image/png").replace(/^.*,/, "");
      },
      {
        ...viewport,
        statusBar: safari.statusBar,
        figures: Object.entries(images).map(([name, png]) => ({
          caption: `${name} · ${id}`,
          png: png.toString("base64"),
        })),
      },
    );
    writeFileSync(path, Buffer.from(sheet, "base64"));
  } finally {
    await page.close();
  }
}

export async function checkFrames(
  frames: readonly Frame[],
  app: App,
  folder: string,
): Promise<Outcome> {
  const checked = await inBatches(frames, async (frame) => {
    const { id, stem, html } = frame;
    try {
      const drawn = await renderFrame(app.browser, html, (page) =>
        page.screenshot(),
      );
      if (drawn.problems.length) throw new Error(drawn.problems.join("; "));
      const built = await showApp(app, frame, capture);
      const sheet = join(folder, `${stem}.png`);
      await saveSheet(
        app.browser,
        id,
        { Frame: drawn.result, App: built },
        sheet,
      );
      return {
        saved: [
          `${id}: ${sheet}`,
          ...drawn.notes.map((note) => `  note: ${note}`),
        ],
      };
    } catch (error) {
      return { saved: [], problem: `${id}: ${failed(error).stderr ?? ""}` };
    }
  });
  const problems = checked.flatMap(({ problem }) => problem ?? []);
  return {
    status: problems.length ? 1 : 0,
    stdout: checked.flatMap(({ saved }) => saved).join("\n"),
    stderr: problems.join("\n"),
  };
}

async function withServedApp<T>(
  env: NodeJS.ProcessEnv,
  use: (baseURL: string) => Promise<T>,
): Promise<T> {
  const { webServer } = playwrightConfig;
  if (!webServer || Array.isArray(webServer) || !webServer.wait?.stdout)
    throw new Error("playwright.config.ts names no server to wait for.");
  const ready = webServer.wait.stdout;
  const bin = join(import.meta.dirname, "../node_modules/.bin");
  const server = spawn(webServer.command, {
    cwd: import.meta.dirname,
    shell: true,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...env,
      ...webServer.env,
      PATH: [bin, env.PATH].join(delimiter),
    },
  });
  const stop = () => {
    if (server.pid && server.exitCode === null && server.signalCode === null)
      process.kill(-server.pid, "SIGTERM");
  };
  process.once("exit", stop);
  for (const signal of ["SIGHUP", "SIGINT", "SIGTERM"] as const)
    process.once(signal, () => process.exit(1));
  try {
    const port = await new Promise<string>((started, reject) => {
      let output = "";
      const read = (chunk: Buffer) => {
        output += chunk.toString("utf8");
        const found = ready.exec(output)?.groups?.worker_port;
        if (found) started(found);
      };
      server.stdout.on("data", read);
      server.stderr.on("data", read);
      server.once("error", reject);
      server.once("close", () => {
        reject(new Error(`The app did not start:\n${output}`));
      });
    });
    return await use(`http://localhost:${port}`);
  } finally {
    stop();
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const [issue, dir, ...rest] = args;
    if (!issue || !dir || rest.length) return failed(new Error(usage));
    const frames = readFrames(issue, resolve(dir), systemRunner);
    return withTurn(({ env }) =>
      withServedApp(env, async (baseURL) => {
        const browser = await webkit.launch();
        try {
          return await checkFrames(
            frames,
            { browser, baseURL },
            mkdtempSync(join(tmpdir(), `bloom-frames-${issue}-`)),
          );
        } finally {
          await browser.close();
        }
      }),
    );
  });
}
