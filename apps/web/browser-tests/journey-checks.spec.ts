import { expect, test } from "@playwright/test";
import { watchJourney } from "./journey-checks.ts";

const brokenPages = [
  {
    body: '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">',
    cause: "accessibility: image-alt",
  },
  {
    body: '<img alt="" src="https://outside.invalid/pixel.png">',
    cause: "request left the origin: https://outside.invalid/pixel.png",
  },
  {
    body: '<img alt="" src="/blocked.png">',
    csp: "img-src 'none'",
    cause: "CSP violation: img-src blocked",
  },
  {
    body: '<script>console.error("logged on purpose")</script>',
    cause: "console error: logged on purpose",
  },
  {
    body: '<script>throw new Error("thrown on purpose")</script>',
    cause: "uncaught error: Error: thrown on purpose",
  },
  {
    body: '<script>history.replaceState({}, "", "/broken?day=2026-06-14")</script>',
    cause: "calendar date in a visited URL: /broken?day=2026-06-14",
  },
  {
    body: '<script>history.replaceState({}, "", "/broken/account-test-1")</script>',
    cause: "account ID in a visited URL: /broken/account-test-1",
  },
  {
    body: '<script>document.title = "June 14"; requestAnimationFrame(() => { document.title = "Bloom"; })</script>',
    cause: "calendar date in a page title: June 14",
  },
];

test("each automatic check fails a page that breaks it and names the cause", async ({
  browser,
  baseURL,
}) => {
  const problemsOn = async (body: string, csp = "") => {
    const context = await browser.newContext();
    const findProblems = await watchJourney(context, baseURL);
    const page = await context.newPage();
    await page.route("/broken", (route) =>
      route.fulfill({
        contentType: "text/html",
        headers: { "content-security-policy": csp },
        body: `<!doctype html><html lang="en"><head><title>Bloom</title></head><body><main><h1>Broken</h1>${body}</main></body></html>`,
      }),
    );
    await page.goto("/broken");
    const problems = await findProblems(page);
    await context.close();
    return problems;
  };

  expect(await problemsOn("")).toEqual([]);
  const found = await Promise.all(
    brokenPages.map(({ body, csp }) => problemsOn(body, csp)),
  );

  expect(found).toEqual(
    brokenPages.map(
      ({ cause }) =>
        expect.arrayContaining([expect.stringContaining(cause)]) as unknown,
    ),
  );
});
