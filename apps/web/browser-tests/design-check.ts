import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type Browser, type Route, webkit } from "@playwright/test";
import axe from "axe-core";
import { failed, type Outcome, runCli } from "../../../scripts/lib/cli.ts";

const usage = `Usage: pnpm design:check <dir>

Renders every .dc.html frame in <dir> in Playwright WebKit at 402x874 and saves a screenshot to
<dir>/screenshots/. Fails on text that is cut off or runs past its box or the frame, a button or
link under 44x44 CSS px, text below WCAG 2.2 AA contrast, and a {{ }} template. Prints a note for
content below the fold and for text whose contrast axe cannot compute: judge those on the
screenshot. Open every screenshot: overlaps, icons and poses are not checked.

Frames are untrusted: their scripts never run, and only Google Fonts load from the network. A
canvas upload (/_blob/...) shows as a labelled box.`;

const viewport = { width: 402, height: 874 };
const origin = "http://frame.invalid/";
const noScripts = "script-src 'none'; frame-src 'none'; object-src 'none'";
const framesAtOnce = 4;
const uploadBox = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="1" y="1" width="46" height="46" fill="#eee" stroke="#555" stroke-dasharray="4"/><text x="24" y="28" font-family="sans-serif" font-size="12" text-anchor="middle">upload</text></svg>`;

const isGoogleFont = (url: string) =>
  /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(url);

const answer = (html: string) => (route: Route) => {
  const url = route.request().url();
  if (url === origin)
    return route.fulfill({
      contentType: "text/html; charset=utf-8",
      headers: { "Content-Security-Policy": noScripts },
      body: html,
    });
  if (url.startsWith(`${origin}_blob/`))
    return route.fulfill({ contentType: "image/svg+xml", body: uploadBox });
  return isGoogleFont(url) ? route.continue() : route.abort();
};

interface Findings {
  problems: string[];
  notes: string[];
}

async function inspectFrame(): Promise<Findings> {
  const problems = new Set<string>();
  const belowFold = new Set<string>();
  const uncomputed = new Set<string>();
  const slack = 1;
  const tag = (element: Element) => `<${element.localName}>`;
  const name = (element: Element) => {
    const label = element.getAttribute("aria-label") ?? "";
    const text = (element.textContent.trim() ? element.textContent : label)
      .trim()
      .replace(/\s+/g, " ");
    return `${tag(element)} "${text.length > 40 ? `${text.slice(0, 40)}…` : text}"`;
  };
  const isVisible = (element: Element) =>
    element.checkVisibility({
      opacityProperty: true,
      visibilityProperty: true,
    });

  const lineBoxes = (text: Text, element: Element) => {
    const range = document.createRange();
    range.selectNodeContents(text);
    const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
    return [...range.getClientRects()]
      .filter(({ width }) => width > 0)
      .map(({ left, right, top, bottom }) => {
        const trim = Math.max(0, (bottom - top - lineHeight) / 2 || 0);
        return { left, right, top: top + trim, bottom: bottom - trim };
      });
  };

  const checkText = (text: Text, element: Element) => {
    const lines = lineBoxes(text, element);
    if (!lines.length) return;
    const left = Math.min(...lines.map((line) => line.left));
    const right = Math.max(...lines.map((line) => line.right));
    const top = Math.min(...lines.map((line) => line.top));
    const bottom = Math.max(...lines.map((line) => line.bottom));
    let inFlow = true;
    let position = "static";
    let scrolledOut = false;

    for (
      let box: Element | null = element;
      box && box !== document.body;
      box = box.parentElement
    ) {
      const style = getComputedStyle(box);
      const skipped =
        position === "fixed" ||
        (position === "absolute" && style.position === "static");
      if (
        !skipped &&
        style.display !== "inline" &&
        style.display !== "contents"
      ) {
        const edge = box.getBoundingClientRect();
        if (edge.width <= 1 && edge.height <= 1) return;
        const pastLeft = left < edge.left - slack;
        const pastRight = right > edge.right + slack;
        const pastTop = top < edge.top - slack;
        const pastBottom = bottom > edge.bottom + slack;
        const scrollsX = /auto|scroll/.test(style.overflowX);
        const scrollsY = /auto|scroll/.test(style.overflowY);
        const cut =
          (!scrollsX &&
            ((pastLeft && edge.left > slack) ||
              (pastRight && edge.right < innerWidth - slack))) ||
          (!scrollsY &&
            ((pastTop && edge.top > slack) ||
              (pastBottom && edge.bottom < innerHeight - slack)));
        if (cut && style.overflow !== "visible") {
          problems.add(`${name(element)} is cut off by ${tag(box)}`);
          return;
        }
        if (cut && inFlow) {
          problems.add(`${name(element)} runs past its box ${tag(box)}`);
          return;
        }
        if (
          ((pastLeft || pastRight) && scrollsX) ||
          ((pastTop || pastBottom) && scrollsY)
        ) {
          scrolledOut = true;
          break;
        }
        position = "static";
      }
      if (/absolute|fixed/.test(style.position)) {
        position = style.position;
        inFlow = false;
      }
    }

    if (scrolledOut || bottom > innerHeight + slack)
      belowFold.add(name(element));
    else if (left < -slack || right > innerWidth + slack || top < -slack)
      problems.add(`${name(element)} runs past the frame`);
  };

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    const element = text.parentElement;
    if (element && text.data.trim() && isVisible(element))
      checkText(text, element);
  }

  for (const target of document.querySelectorAll(
    "button, a, [role=button], [role=link]",
  )) {
    const { width, height } = target.getBoundingClientRect();
    if (isVisible(target) && (width < 43.99 || height < 43.99))
      problems.add(
        `${name(target)} is ${String(Math.round(width * 10) / 10)}x${String(Math.round(height * 10) / 10)} CSS px, under 44x44`,
      );
  }

  const { violations, incomplete } = await (
    window as unknown as { axe: typeof axe }
  ).axe.run({
    runOnly: ["color-contrast"],
    elementRef: true,
  });
  const contrastOf = (results: typeof violations) =>
    results.flatMap(({ nodes }) =>
      nodes.map(({ element, any }) => ({
        text: element ? name(element) : "an element",
        data: any[0]?.data as {
          contrastRatio: number;
          expectedContrastRatio: string;
        },
      })),
    );
  for (const { text, data } of contrastOf(violations))
    problems.add(
      `${text} has contrast ${String(data.contrastRatio)}:1, under ${data.expectedContrastRatio}`,
    );
  for (const { text } of contrastOf(incomplete)) uncomputed.add(text);

  const notes: string[] = [];
  if (belowFold.size)
    notes.push(`below the fold or scrolled out: ${[...belowFold].join(", ")}`);
  if (uncomputed.size)
    notes.push(`contrast not computed: ${[...uncomputed].join(", ")}`);
  return { problems: [...problems], notes };
}

async function checkFrame(
  browser: Browser,
  html: string,
  screenshot: string,
): Promise<Findings> {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: false,
    serviceWorkers: "block",
  });
  try {
    const problems: string[] = [];
    const notes: string[] = [];
    context.on("requestfailed", (request) => {
      const url = request.url();
      (isGoogleFont(url) ? problems : notes).push(`did not load ${url}`);
    });
    if (html.includes("{{"))
      problems.push(
        "uses {{ }} templates, which only the canvas fills; write the values out",
      );
    await context.route("**/*", answer(html));
    const page = await context.newPage();
    await page.goto(origin);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.screenshot({ path: screenshot });
    await page.evaluate(axe.source);
    const found = await page.evaluate(inspectFrame);
    return {
      problems: [...problems, ...found.problems],
      notes: [...notes, ...found.notes],
    };
  } finally {
    await context.close();
  }
}

export async function checkDesign(
  args: readonly string[],
  browser: Browser,
): Promise<Outcome> {
  const [folder, ...rest] = args;
  if (!folder || rest.length) return failed(new Error(usage));
  const dir = resolve(folder);
  const extension = ".dc.html";
  const stems = readdirSync(dir)
    .filter((file) => file.endsWith(extension))
    .map((file) => file.slice(0, -extension.length))
    .sort();
  if (!stems.length) return failed(new Error(`No .dc.html frame in ${dir}`));

  const screenshots = join(dir, "screenshots");
  mkdirSync(screenshots, { recursive: true });
  const checked: (Findings & { stem: string; screenshot: string })[] = [];
  for (let start = 0; start < stems.length; start += framesAtOnce)
    checked.push(
      ...(await Promise.all(
        stems.slice(start, start + framesAtOnce).map(async (stem) => {
          const screenshot = join(screenshots, `${stem}.png`);
          const html = readFileSync(join(dir, stem + extension), "utf8");
          return {
            stem,
            screenshot,
            ...(await checkFrame(browser, html, screenshot)),
          };
        }),
      )),
    );
  const report = checked.flatMap(({ stem, screenshot, notes }) => [
    `${stem}: ${screenshot}`,
    ...notes.map((note) => `  note: ${note}`),
  ]);
  const failures = checked.flatMap(({ stem, problems }) =>
    problems.map((problem) => `${stem}: ${problem}`),
  );
  return {
    status: failures.length ? 1 : 0,
    stdout: report.join("\n"),
    stderr: failures.join("\n"),
  };
}

if (import.meta.main) {
  await runCli(usage, async (args) => {
    const browser = await webkit.launch();
    try {
      return await checkDesign(args, browser);
    } finally {
      await browser.close();
    }
  });
}
