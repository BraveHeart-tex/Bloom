import { join } from "node:path";
import type { BrowserContext, Page } from "@playwright/test";

const harnessPath = "/local-harness/";
const harnessBuild = join(
  import.meta.dirname,
  "../node_modules/.tmp/browser-tests/harness",
);

export async function openHarness(
  context: BrowserContext,
  headers: Record<string, string> = {},
): Promise<Page> {
  const page = await context.newPage();
  await page.route(`**${harnessPath}**`, (route) => {
    const file = new URL(route.request().url()).pathname.slice(
      harnessPath.length,
    );
    return route.fulfill({
      path: join(harnessBuild, file || "index.html"),
      headers,
    });
  });
  await page.goto(harnessPath);
  return page;
}
