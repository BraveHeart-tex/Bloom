import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Browser, test } from "@playwright/test";
import type { Lab } from "./lab-check.ts";

const labBuild = join(
  import.meta.dirname,
  "../node_modules/.tmp/browser-tests/lab",
);

export type Frames = Record<string, Record<string, string>>;

export const saved = (file = "") => test.info().outputPath("lab", file);

export const labOf = (browser: Browser): Lab => ({
  browser,
  build: labBuild,
  url: "http://localhost/local-lab/",
  saved: saved(),
});

export const labShowing = (browser: Browser, frames: Frames) =>
  labOf({
    newPage: () => browser.newPage(),
    newContext: async (settings) => {
      const context = await browser.newContext(settings);
      await context.addInitScript((frames) => {
        window.syntheticFramesByDirection = frames;
      }, frames);
      return context;
    },
  } as Browser);

export const sizeOf = (file: string) => {
  const png = readFileSync(file);
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
};
