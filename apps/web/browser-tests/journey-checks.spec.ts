import { expect, test as base } from "@playwright/test";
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
  {
    markup:
      '<button id="narrow" style="box-sizing:border-box;width:43px;height:60px">A</button>',
    cause: 'touch target 43x60 CSS px, under 44x44: <button id="narrow"',
  },
  {
    markup:
      '<a id="short" href="/x" style="display:inline-block;width:60px;height:43px">B</a>',
    cause: 'touch target 60x43 CSS px, under 44x44: <a id="short"',
  },
  {
    markup:
      '<label style="display:block;width:200px;height:30px"><input id="low-label" type="checkbox"> C</label>',
    cause: 'touch target 200x30 CSS px, under 44x44: <input id="low-label"',
  },
  {
    markup:
      "<style>@keyframes spin { to { rotate: 1turn } }</style><p id='spins' style='animation: spin 1s infinite'>D</p>",
    cause: 'moves despite reduced motion: <p id="spins"',
  },
  {
    markup: '<p id="fades" style="transition: opacity 0.2s">E</p>',
    cause: 'moves despite reduced motion: <p id="fades"',
  },
  {
    markup:
      '<style>#dot::before { content: "."; transition: opacity 0.2s }</style><p id="dot">F</p>',
    cause: 'moves despite reduced motion: ::before of <p id="dot"',
  },
  {
    markup:
      '<p id="scripted">G</p><script>scripted.animate({ opacity: [0, 1] }, { duration: 1000, iterations: Infinity })</script>',
    cause: 'moves despite reduced motion: <p id="scripted"',
  },
];

const accepted = `
  <style>
    @keyframes spin { to { rotate: 1turn } }
    .moves { animation: spin 1s infinite; transition: opacity 0.2s }
    @media (prefers-reduced-motion: reduce) {
      .moves { animation: none; transition: none }
    }
  </style>
  <p class="moves">Moves only when allowed</p>
  <button style="width:44px;height:44px">A</button>
  <button style="display:none">Hidden</button>
  <label style="display:flex;width:200px;height:44px"><input type="checkbox"> Small checkbox</label>`;

const test = base.extend<{
  open: (path: string, markup: string) => Promise<void>;
}>({
  open: async ({ page }, use) => {
    await use(async (path, markup) => {
      await page.route(path, (route) =>
        route.fulfill({
          contentType: "text/html",
          headers: { "content-security-policy": "connect-src 'none'" },
          body: `<!doctype html><html lang="en"><head><title>Bloom</title></head><body><main><h1>Page</h1>${markup}</main></body></html>`,
        }),
      );
      await page.goto(path);
    });
  },
});

test("each automatic check passes a clean page, fails a broken one and names the cause", async ({
  page,
  context,
  baseURL,
  open,
}) => {
  const { problems, checkPage } = await watchJourney(context, baseURL);

  await open("/clean", accepted);
  await checkPage(page);
  expect([...problems]).toEqual([]);

  await open("/broken", violations.map(({ markup }) => markup).join(""));
  await checkPage(page);
  expect([...problems]).toEqual(
    expect.arrayContaining(
      violations.map(({ cause }) => expect.stringContaining(cause) as unknown),
    ),
  );
});

test("a problem on a checked state is still reported after the journey leaves that state", async ({
  page,
  context,
  baseURL,
  open,
}) => {
  const { problems, checkPage } = await watchJourney(context, baseURL);

  await open(
    "/dialog",
    '<button id="small" style="height:20px">Close</button>',
  );
  await checkPage(page);
  await open("/closed", accepted);
  await checkPage(page);

  expect([...problems]).toEqual([
    expect.stringContaining('under 44x44: <button id="small"'),
  ]);
});

test("axe is reused within a document while mutations and reloads are checked afresh", async ({
  page,
  context,
  baseURL,
  open,
}) => {
  const { checkPage } = await watchJourney(context, baseURL);
  await open("/reuse", accepted);
  expect(await checkPage(page)).toEqual([]);
  const injected = await page.evaluateHandle((): unknown =>
    Reflect.get(window, "axe"),
  );

  expect(await checkPage(page)).toEqual([]);
  expect(
    await page.evaluate(
      (original) => Reflect.get(window, "axe") === original,
      injected,
    ),
  ).toBe(true);

  await page.locator("main").evaluate((main) => {
    main.append(document.createElement("img"));
  });
  expect(await checkPage(page)).toEqual([
    expect.stringContaining("accessibility: image-alt"),
  ]);

  await page.reload();
  expect(await page.evaluate(() => Reflect.has(window, "axe"))).toBe(false);
  expect(await checkPage(page)).toEqual([]);
  await page.locator("main").evaluate((main) => {
    main.append(document.createElement("img"));
  });
  expect(await checkPage(page)).toEqual([
    expect.stringContaining("accessibility: image-alt"),
  ]);
  await injected.dispose();
});
