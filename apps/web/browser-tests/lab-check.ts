import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { type Browser, type Page, webkit } from "@playwright/test";
import { build } from "vite";
import { failed, type Outcome, runCli } from "../../../scripts/lib/cli.ts";
import { recordAppActivity, settle } from "./app-readiness.ts";
import {
  addPageTools,
  type Findings,
  inBatches,
  inspectPage,
  readTokens,
  type Tokens,
  viewport,
} from "./design-check.ts";
import { capture } from "./frames-check.ts";
import { findOverlaps } from "./overlap-check.ts";
import { findSmallTargets } from "./page-checks.ts";

const usage = `Usage: pnpm lab:check <n> [--zoom <frame> <element>]

Builds the design lab and renders each frame of ticket <n> in Playwright WebKit at 402x874, with the
installed app's safe areas. Fails on text that is cut off, a control under 44x44 CSS px, text below
WCAG 2.2 AA contrast, and content that overlaps or covers other content. A fixed or sticky layer
with a background, such as the tab bar, may cover what scrolls under it. Prints a note for a color,
shadow or corner radius without a token: decide those before approval.

Open only the paths it prints:
- The first run in which every frame passes prints one half-size sheet per direction.
- A later run prints a full-size crop of the area that changed since the image last shown, or the
  whole frame when it is new. Any other passing frame is "unchanged".
- A failing frame prints its problems and no path.

Only the first 874 px of a frame are captured and compared: a note names the content below.
--zoom skips the checks and captures the one element that <element>, a Playwright selector such as
'role=button[name="Settings"]', matches in <frame>, at the phone's 3x resolution.

Images are kept in bloom-lab-<worktree>-<n> in the system's temporary folder. Delete that folder to
see every frame again.`;

export const readyLimit = 5_000;
const phoneScale = 3;

export interface Lab {
  browser: Browser;
  build: string;
  url: string;
  saved: string;
}

interface Direction {
  id: string;
  name: string;
  frames: string[];
}

interface Checked extends Findings {
  frame: string;
  png?: Buffer;
}

export const messageOf = (error: unknown) => failed(error).stderr ?? "";
export const stemOf = (frame: string) => frame.replace(/^\d+·/, "");

const clock = "2026-12-22T12:00:00";

export async function openLab<T>(
  lab: Lab,
  params: Record<string, string>,
  use: (page: Page, tokens: Tokens) => Promise<T>,
  scale = 1,
): Promise<{ result: T; notes: string[] }> {
  const context = await lab.browser.newContext({
    viewport,
    deviceScaleFactor: scale,
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  try {
    const notes: string[] = [];
    const errors: string[] = [];
    // CONSTRAINT: record before setting the clock, because fake timers post messages the recorder would count.
    await recordAppActivity(context);
    await context.clock.setFixedTime(clock);
    await context.route("**/*", (route) => {
      const url = route.request().url();
      const path = url.startsWith(lab.url)
        ? new URL(url).pathname.slice(new URL(lab.url).pathname.length)
        : undefined;
      const file = join(lab.build, path === "" ? "index.html" : (path ?? ""));
      if (path !== undefined && existsSync(file))
        return route.fulfill({ path: file });
      notes.push(`did not load ${url}`);
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", ({ message }) => errors.push(message));
    const tokens = await readTokens(page);
    try {
      await page.goto(`${lab.url}?${new URLSearchParams(params).toString()}`);
      await page
        .locator("#root > *")
        .first()
        .waitFor({ state: "attached", timeout: readyLimit });
      await settle(page, readyLimit);
    } catch (error) {
      if (!errors.length) throw error;
    }
    if (errors.length) throw new Error(errors.join("; "));
    return { result: await use(page, tokens), notes };
  } finally {
    await context.close();
  }
}

async function readDirections(lab: Lab, ticket: string) {
  const { result } = await openLab(lab, { ticket }, async (page) => {
    const directions = await page
      .locator("section:has(iframe)")
      .evaluateAll((sections): Direction[] =>
        sections.map((section) => ({
          id: section.getAttribute("aria-labelledby") ?? "",
          name: section.querySelector("h2")?.textContent ?? "",
          frames: [...section.querySelectorAll("iframe")].map(
            ({ title }) => title,
          ),
        })),
      );
    if (!directions.length)
      throw new Error(
        `No lab frame for ticket ${ticket}. ${await page.locator("#root").innerText()}`,
      );
    return directions;
  });
  return result;
}

async function checkFrame(lab: Lab, frame: string): Promise<Checked> {
  try {
    const { result, notes } = await openLab(
      lab,
      { frame, "safe-area": "installed" },
      async (page, tokens) => {
        const png = await capture(page);
        await page.evaluate(addPageTools);
        const found = await inspectPage(page, tokens, { isLab: true });
        const problems = [
          ...found.problems,
          ...(await findSmallTargets(page)),
          ...(await findOverlaps(page)),
        ];
        return { png, problems, notes: found.notes };
      },
    );
    return { frame, ...result, notes: [...notes, ...result.notes] };
  } catch (error) {
    return { frame, problems: [messageOf(error)], notes: [] };
  }
}

const drawSheet = (page: Page, frames: { name: string; png: string }[]) =>
  page.evaluate(
    async ({ frames, width, height }) => {
      const most = 7;
      const gap = 12;
      const caption = 20;
      const columns = Math.min(most, frames.length);
      const rows = Math.ceil(frames.length / most);
      const canvas = document.createElement("canvas");
      canvas.width = gap + columns * (width + gap);
      canvas.height = gap + rows * (height + caption + gap);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no canvas to draw the sheet on");
      context.fillStyle = "#888";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#fff";
      context.font = "12px sans-serif";
      context.imageSmoothingQuality = "high";
      for (const [index, { name, png }] of frames.entries()) {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const left = gap + (index % most) * (width + gap);
        const top = gap + Math.floor(index / most) * (height + caption + gap);
        context.fillText(name, left, top + 12, width);
        context.drawImage(image, left, top + caption, width, height);
      }
      return canvas.toDataURL("image/png").replace(/^.*,/, "");
    },
    { frames, width: viewport.width / 2, height: viewport.height / 2 },
  );

const antialiasingNoise = { pixels: 100, channel: 8 };

export const cropChange = (
  page: Page,
  before: string,
  after: string,
  { sideBySide = false } = {},
) =>
  page.evaluate(
    async ({ before, after, sideBySide, noise }) => {
      const margin = 24;
      const gap = 12;
      const load = async (png: string) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        return image;
      };
      const images = [await load(before), await load(after)] as const;
      const width = Math.max(...images.map((image) => image.width));
      const height = Math.max(...images.map((image) => image.height));
      const draw = (image: HTMLImageElement) => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("no canvas to compare the frame on");
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, width, height);
        return { canvas, data };
      };
      const old = draw(images[0]);
      const { canvas, data } = draw(images[1]);
      let [left, top, right, bottom] = [width, height, -1, -1];
      let changed = 0;
      let most = 0;
      for (let index = 0; index < width * height; index += 1) {
        const start = index * 4;
        let difference = 0;
        for (let channel = start; channel < start + 4; channel += 1)
          difference = Math.max(
            difference,
            Math.abs((data[channel] ?? 0) - (old.data[channel] ?? 0)),
          );
        if (!difference) continue;
        changed += 1;
        most = Math.max(most, difference);
        const x = index % width;
        const y = Math.floor(index / width);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      if (changed <= noise.pixels && most <= noise.channel) return undefined;
      left = Math.max(0, left - margin);
      top = Math.max(0, top - margin);
      const cropWidth = Math.min(width, right + 1 + margin) - left;
      const cropHeight = Math.min(height, bottom + 1 + margin) - top;
      const shown = sideBySide ? [old.canvas, canvas] : [canvas];
      const crop = document.createElement("canvas");
      crop.width = shown.length * (cropWidth + gap) - gap;
      crop.height = cropHeight;
      const context = crop.getContext("2d");
      if (!context) throw new Error("no canvas to draw the crop on");
      context.fillStyle = "#888";
      context.fillRect(0, 0, crop.width, crop.height);
      for (const [index, side] of shown.entries())
        context.drawImage(
          side,
          left,
          top,
          cropWidth,
          cropHeight,
          index * (cropWidth + gap),
          0,
          cropWidth,
          cropHeight,
        );
      return crop.toDataURL("image/png").replace(/^.*,/, "");
    },
    { before, after, sideBySide, noise: antialiasingNoise },
  );

export function save(file: string, png: Buffer) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, png);
  return file;
}

async function showChanges(
  lab: Lab,
  directions: readonly Direction[],
  checked: readonly Checked[],
) {
  const shown = join(lab.saved, "shown");
  const shownFile = (frame: string) => join(shown, `${stemOf(frame)}.png`);
  const hasFailed = checked.some(
    ({ png, problems }) => !png || problems.length,
  );
  const waits = !existsSync(shown) && hasFailed;
  const page = await lab.browser.newPage();

  const describe = async (
    { frame, png, problems }: Checked,
    isNew: boolean,
  ) => {
    if (!png || problems.length) return "failed";
    if (isNew) return "passed";
    const last = shownFile(frame);
    const crop = existsSync(last)
      ? await cropChange(
          page,
          readFileSync(last, "base64"),
          png.toString("base64"),
        )
      : png.toString("base64");
    if (crop === undefined) return "unchanged";
    const file = join(lab.saved, "changed", `${stemOf(frame)}.png`);
    save(file, Buffer.from(crop, "base64"));
    save(last, png);
    return file;
  };

  try {
    const lines: string[] = [];
    for (const { id, name, frames } of directions) {
      const results = checked.filter(({ frame }) => frames.includes(frame));
      const isNew = !frames.some((frame) => existsSync(shownFile(frame)));
      const passed = results.flatMap(({ frame, png, problems }) =>
        png && !problems.length ? [{ frame, png }] : [],
      );
      if (isNew && !waits && passed.length === frames.length) {
        const sheet = await drawSheet(
          page,
          passed.map(({ frame, png }) => ({
            name: stemOf(frame),
            png: png.toString("base64"),
          })),
        );
        const file = join(lab.saved, `${id}.png`);
        lines.push(`${name}: ${save(file, Buffer.from(sheet, "base64"))}`);
        for (const { frame, png } of passed) save(shownFile(frame), png);
      }
      for (const result of results)
        lines.push(
          `${result.frame}: ${await describe(result, isNew)}`,
          ...result.notes.map((note) => `  note: ${note}`),
        );
    }
    return lines;
  } finally {
    await page.close();
  }
}

async function zoom(
  lab: Lab,
  directions: readonly Direction[],
  wanted: string,
  element: string,
): Promise<Outcome> {
  const all = directions.flatMap(({ frames }) => frames);
  const frame = all.find((id) => id === wanted || stemOf(id) === wanted);
  if (!frame)
    throw new Error(`No frame ${wanted}. The frames are: ${all.join(", ")}`);
  const { result } = await openLab(
    lab,
    { frame, "safe-area": "installed" },
    async (page) => {
      const target = page.locator(element);
      const count = await target.count();
      if (count !== 1)
        throw new Error(
          `${element} matches ${String(count)} elements in ${frame}, not one.`,
        );
      return target.screenshot({ animations: "disabled" });
    },
    phoneScale,
  );
  const part = element.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "");
  const file = join(lab.saved, "zoom", `${stemOf(frame)}-${part}.png`);
  return { status: 0, stdout: `${frame}: ${save(file, result)}` };
}

function readArgs(args: readonly string[]) {
  const [ticket = "", flag, frame, element, ...rest] = args;
  const zooms = flag === "--zoom" && frame && element && !rest.length;
  if (!/^\d+$/.test(ticket) || (args.length > 1 && !zooms))
    throw new Error(usage);
  return { ticket, zoomed: zooms ? { frame, element } : undefined };
}

export async function checkLab(
  args: readonly string[],
  lab: Lab,
): Promise<Outcome> {
  const { ticket, zoomed } = readArgs(args);
  const directions = await readDirections(lab, ticket);
  if (zoomed) return zoom(lab, directions, zoomed.frame, zoomed.element);
  const checked = await inBatches(
    directions.flatMap(({ frames }) => frames),
    (frame) => checkFrame(lab, frame),
  );
  const failures = checked.flatMap(({ frame, problems }) =>
    problems.map((problem) => `${frame}: ${problem}`),
  );
  return {
    status: failures.length ? 1 : 0,
    stdout: (await showChanges(lab, directions, checked)).join("\n"),
    stderr: failures.join("\n"),
  };
}

export const buildLab = (web: string, outDir: string) =>
  build({
    root: join(web, "lab"),
    logLevel: "error",
    build: { outDir, emptyOutDir: true },
  });

export const savedFolder = (worktree: string, ticket: string) =>
  join(tmpdir(), `bloom-lab-${worktree}-${ticket}`);

if (import.meta.main) {
  await runCli(usage, async (args) => {
    const { ticket } = readArgs(args);
    const web = join(import.meta.dirname, "..");
    const outDir = join(web, "node_modules/.tmp/lab-check");
    await buildLab(web, outDir);
    const worktree = basename(join(web, "../.."));
    const browser = await webkit.launch();
    try {
      return await checkLab(args, {
        browser,
        build: outDir,
        url: "http://localhost/",
        saved: savedFolder(worktree, ticket),
      });
    } finally {
      await browser.close();
    }
  });
}
