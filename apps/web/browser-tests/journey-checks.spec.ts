import { expect, test } from "@playwright/test";
import { watchJourney } from "./journey-checks.ts";

const violations = [
  {
    markup: '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">',
    cause: "accessibility: image-alt",
  },
  {
    markup: '<img alt="" src="https://outside.invalid/pixel.png">',
    cause: "request left the origin: https://outside.invalid/pixel.png",
  },
  {
    markup: '<script>fetch("/blocked").catch(() => {})</script>',
    cause: "CSP violation: connect-src blocked",
  },
  {
    markup: '<script>console.error("logged on purpose")</script>',
    cause: "console error: logged on purpose",
  },
  {
    markup: '<script>throw new Error("thrown on purpose")</script>',
    cause: "uncaught error: Error: thrown on purpose",
  },
  {
    markup:
      '<script>history.replaceState({}, "", "/broken?day=2026-06-14")</script>',
    cause: "calendar date in a visited URL: /broken?day=2026-06-14",
  },
  {
    markup:
      '<script>history.replaceState({}, "", "/broken/account-test-1")</script>',
    cause: "account ID in a visited URL: /broken/account-test-1",
  },
  {
    markup: '<script>document.title = "June 14"</script>',
    cause: "calendar date in a page title: June 14",
  },
];

test("each automatic check passes a clean page, fails a broken one and names the cause", async ({
  page,
  context,
  baseURL,
}) => {
  const findProblems = await watchJourney(context, baseURL);
  const open = async (path: string, markup: string) => {
    await page.route(path, (route) =>
      route.fulfill({
        contentType: "text/html",
        headers: { "content-security-policy": "connect-src 'none'" },
        body: `<!doctype html><html lang="en"><head><title>Bloom</title></head><body><main><h1>Page</h1>${markup}</main></body></html>`,
      }),
    );
    await page.goto(path);
    return findProblems(page);
  };

  expect(await open("/clean", "")).toEqual([]);
  expect(
    await open("/broken", violations.map(({ markup }) => markup).join("")),
  ).toEqual(
    expect.arrayContaining(
      violations.map(({ cause }) => expect.stringContaining(cause) as unknown),
    ),
  );
});
