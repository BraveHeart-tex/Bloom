import { basename, join } from "node:path";
import { type Browser, type Page, webkit } from "@playwright/test";
import { type Outcome, runCli } from "../../../scripts/lib/cli.ts";
import { withApproval } from "../../../scripts/lib/lab-approval.ts";
import { settle } from "./app-readiness.ts";
import { inBatches, viewport } from "./design-check.ts";
import {
  buildLab,
  cropChange,
  type Lab,
  messageOf,
  openLab,
  readyLimit,
  save,
  savedFolder,
  stemOf,
} from "./lab-check.ts";

const usage = `Usage: pnpm lab:compare <n>

Compares each lab frame of design ticket <n> in the working tree with the same frame at the approval
commit that apps/web/lab/<n>/handoff.json names. Both are built with the installed packages and
rendered in Playwright WebKit with the same clock, 402 px wide, over the full height of the page and
of any drawer that scrolls.

- A frame that looks the same prints "match" and no path: there is nothing to open.
- A frame that differs fails and prints one image of the area that differs, with the approved design
  on the left and the working tree on the right. Open every one.
- A frame missing from either side fails before anything renders.`;

export interface Sides {
  approved: Lab;
  built: Lab;
}

const hiddenHeight = (page: Page) =>
  page.evaluate(() =>
    Math.max(
      0,
      ...[...document.body.querySelectorAll("*")]
        .filter((area) => /auto|scroll/.test(getComputedStyle(area).overflowY))
        .map((area) => area.scrollHeight - area.clientHeight),
    ),
  );

async function showScrolledContent(page: Page) {
  let hidden = await hiddenHeight(page);
  let height = viewport.height;
  while (hidden > 0) {
    height += hidden;
    await page.setViewportSize({ ...viewport, height });
    await settle(page, readyLimit);
    const left = await hiddenHeight(page);
    if (left >= hidden) return left;
    hidden = left;
  }
  return 0;
}

async function captureWhole(side: keyof Sides, lab: Lab, frame: string) {
  try {
    const { result, notes } = await openLab(
      lab,
      { frame, "safe-area": "installed" },
      async (page) => {
        const hidden = await showScrolledContent(page);
        const png = await page.screenshot({
          animations: "disabled",
          fullPage: true,
        });
        return { png, hidden };
      },
    );
    return {
      png: result.png.toString("base64"),
      notes: [
        ...notes,
        ...(result.hidden
          ? [`${String(result.hidden)} px of a scroll area were not compared`]
          : []),
      ].map((note) => `${side}: ${note}`),
    };
  } catch (error) {
    throw new Error(`${side}: ${messageOf(error)}`, { cause: error });
  }
}

async function compareFrame(
  browser: Browser,
  { approved, built }: Sides,
  frame: string,
) {
  try {
    const before = await captureWhole("approved", approved, frame);
    const after = await captureWhole("built", built, frame);
    const page = await browser.newPage();
    try {
      const crop = await cropChange(page, before.png, after.png, {
        sideBySide: true,
      });
      const file = join(built.saved, "compared", `${stemOf(frame)}.png`);
      return {
        isMatch: crop === undefined,
        lines: [
          `${frame}: ${crop === undefined ? "match" : save(file, Buffer.from(crop, "base64"))}`,
          ...[...before.notes, ...after.notes].map((note) => `  note: ${note}`),
        ],
      };
    } finally {
      await page.close();
    }
  } catch (error) {
    return {
      isMatch: false,
      lines: [`${frame}: failed: ${messageOf(error)}`],
    };
  }
}

export async function compareLab(
  browser: Browser,
  frames: readonly string[],
  sides: Sides,
): Promise<Outcome> {
  const compared = await inBatches(frames, (frame) =>
    compareFrame(browser, sides, frame),
  );
  return {
    status: compared.every(({ isMatch }) => isMatch) ? 0 : 1,
    stdout: compared.flatMap(({ lines }) => lines).join("\n"),
  };
}

if (import.meta.main) {
  await runCli(usage, async (args) => {
    const [ticket = "", ...rest] = args;
    if (!/^[1-9]\d*$/.test(ticket) || rest.length) throw new Error(usage);
    const web = join(import.meta.dirname, "..");
    const root = join(web, "../..");
    return withApproval(root, ticket, async ({ tree, frames }) => {
      const approvedWeb = join(tree, "apps/web");
      const builds = {
        approved: join(approvedWeb, "node_modules/.tmp/lab-compare"),
        built: join(web, "node_modules/.tmp/lab-compare"),
      };
      await buildLab(approvedWeb, builds.approved);
      await buildLab(web, builds.built);
      const browser = await webkit.launch();
      const labOf = (build: string): Lab => ({
        browser,
        build,
        url: "http://localhost/",
        saved: savedFolder(basename(root), ticket),
      });
      try {
        return await compareLab(browser, frames, {
          approved: labOf(builds.approved),
          built: labOf(builds.built),
        });
      } finally {
        await browser.close();
      }
    });
  });
}
