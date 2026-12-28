import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type Browser, type Page, type Route, webkit } from "@playwright/test";
import axe from "axe-core";
import { failed, type Outcome, runCli } from "../../../scripts/lib/cli.ts";

const usage = `Usage: pnpm design:check <dir>

Renders every .dc.html frame in <dir> in Playwright WebKit at 402x874 and saves a screenshot to
<dir>/screenshots/. Fails on text that is cut off or runs past its box or the frame, a button or
link under 44x44 CSS px, text below WCAG 2.2 AA contrast, and a {{ }} template. Prints a note for
content below the fold and for text whose contrast axe cannot compute: judge those on the
screenshot. Open every screenshot: overlaps, icons and poses are not checked.

Also prints a note for each distinct color, shadow and corner radius of a visible element that
matches no token in apps/web/src/app/app.css: decide those before approval. An svg in more than one
color is artwork and gets none. ::before, ::after and CSS filters are not read.

Frames are untrusted: their scripts never run, and only Google Fonts load from the network. A
canvas upload (/_blob/...) shows as a labelled box.`;

export const viewport = { width: 402, height: 874 };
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

type Kind = "color" | "radius" | "shadow";
export type Tokens = Record<Kind, { name: string; value: string }[]>;

export interface PageTools {
  isVisible: (element: Element) => boolean;
  name: (element: Element) => string;
  place: (element: Element) => string;
  opaque: (color: string) => string;
  corners: (
    element: Element,
  ) => { value: string; isRound: boolean; isFull: boolean }[];
}

const appCss = new URL("../src/app/app.css", import.meta.url);
const declarations = [
  ...readFileSync(appCss, "utf8").matchAll(/^ +(--[\w-]+):\s*([^;]+);/gm),
].map(([, name = "", value = ""]) => ({ name, value }));

function resolveTokens(declared: typeof declarations): Tokens {
  const { style } = document.documentElement;
  for (const { name, value } of declared) style.setProperty(name, value);
  const probe = document.body.appendChild(document.createElement("div"));
  const resolve = (
    kind: Kind,
    property: "color" | "borderTopLeftRadius" | "boxShadow",
  ) => {
    const names = declared
      .map(({ name }) => name)
      .filter((name) => name.startsWith(`--${kind}-`));
    if (!names.length) throw new Error(`app.css defines no --${kind}-* token`);
    return names.map((name) => {
      probe.style[property] = `var(${name})`;
      return {
        name: name.replace("--color-", "").replace(/^--/, ""),
        value: getComputedStyle(probe)[property],
      };
    });
  };
  return {
    color: resolve("color", "color"),
    radius: resolve("radius", "borderTopLeftRadius"),
    shadow: resolve("shadow", "boxShadow"),
  };
}

export function addPageTools() {
  const canvas = document.createElement("canvas").getContext("2d", {
    willReadFrequently: true,
  });
  const tools: PageTools = {
    isVisible: (element) =>
      element.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      }),
    name(element) {
      const label = element.getAttribute("aria-label") ?? "";
      const text = (element.textContent.trim() ? element.textContent : label)
        .trim()
        .replace(/\s+/g, " ");
      return `<${element.localName}> "${text.length > 40 ? `${text.slice(0, 40)}…` : text}"`;
    },
    place(element) {
      if (element.textContent.trim() || element.ariaLabel)
        return tools.name(element);
      const { x, y, width, height } = element.getBoundingClientRect();
      const [left, top, wide, high] = [x, y, width, height].map(Math.round);
      return `<${element.localName}> ${String(wide)}x${String(high)} at ${String(left)},${String(top)}`;
    },
    opaque(color) {
      if (!canvas) throw new Error("No canvas to compare colors with");
      canvas.fillStyle = `rgb(from ${color} r g b / 1)`;
      canvas.fillRect(0, 0, 1, 1);
      return canvas.getImageData(0, 0, 1, 1).data.join();
    },
    corners(element) {
      const slack = 1;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const [width, height] =
        element instanceof HTMLElement
          ? [element.offsetWidth, element.offsetHeight]
          : [rect.width, rect.height];
      const corners = [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
      ].map((value) => {
        const [x = "0", y = x] = value.split(" ");
        const px = (radius: string, side: number) =>
          parseFloat(radius) * (radius.endsWith("%") ? side / 100 : 1);
        return { value, x: px(x, width), y: px(y, height) };
      });
      const [topLeft, topRight, bottomRight, bottomLeft] = corners.map(
        ({ x }) => (x > 0 ? 1 : 0),
      ) as [number, number, number, number];
      const fullyRounded = Math.min(
        width / Math.max(topLeft + topRight, bottomLeft + bottomRight, 1),
        height / Math.max(topLeft + bottomLeft, topRight + bottomRight, 1),
      );
      return corners.map(({ value, x, y }) => ({
        value,
        isRound: x > 0,
        isFull: x > 0 && Math.min(x, y) >= fullyRounded - slack,
      }));
    },
  };
  Object.assign(window, { frameTools: tools });
}

export interface Findings {
  problems: string[];
  notes: string[];
}

async function inspectFrame({
  tokens,
  isLab,
}: {
  tokens: Tokens;
  isLab: boolean;
}): Promise<Findings> {
  const { isVisible, name, place, opaque, corners } = (
    window as unknown as { frameTools: PageTools }
  ).frameTools;
  const problems = new Set<string>();
  const belowFold = new Set<string>();
  const uncomputed = new Set<string>();
  const slack = 1;
  const tag = (element: Element) => `<${element.localName}>`;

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

  for (const target of isLab
    ? []
    : document.querySelectorAll("button, a, [role=button], [role=link]")) {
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

  const untokened = new Map<string, string>();
  const report = (kind: Kind, value: string, element: Element) => {
    const key = `${kind} ${value}`;
    if (!untokened.has(key)) untokened.set(key, place(element));
  };

  const tokenColors = new Set(tokens.color.map(({ value }) => opaque(value)));
  const isToken = (kind: Kind, value: string) =>
    tokens[kind].some((token) => token.value === value);
  const isPainted = (color: string) =>
    color !== "none" && !/^rgba\(.*, 0\)$|\/ 0\)$/.test(color);
  const checkColors = (colors: string[], element: Element) => {
    for (const color of colors.filter(isPainted))
      if (!tokenColors.has(opaque(color))) report("color", color, element);
  };

  const sides = ["Top", "Right", "Bottom", "Left"] as const;
  const boxColors = (element: Element, style: CSSStyleDeclaration) => {
    const hasText = [...element.childNodes].some(
      (node) => node instanceof Text && node.data.trim(),
    );
    const colors = [
      style.backgroundColor,
      ...(style.backgroundImage
        .replace(/url\("[^"]*"\)/g, "")
        .match(/(?:rgba?|color|(?:ok)?l(?:ab|ch))\([^)]*\)/g) ?? []),
    ];
    if (hasText || element.matches("input, select, textarea"))
      colors.push(style.color);
    if (hasText && style.textDecorationLine !== "none")
      colors.push(style.textDecorationColor);
    for (const side of sides)
      if (parseFloat(style[`border${side}Width`]))
        colors.push(style[`border${side}Color`]);
    if (style.outlineStyle !== "none" && parseFloat(style.outlineWidth))
      colors.push(style.outlineColor);
    return colors;
  };

  const checkRadii = (element: Element) => {
    for (const { value, isRound, isFull } of corners(element))
      if (isRound && !isFull && !isToken("radius", value))
        report("radius", value, element);
  };

  const checkShadow = (boxShadow: string, element: Element) => {
    let shadow = boxShadow;
    if (isLab) {
      const layers = boxShadow
        .split(/, (?=[a-z])/)
        .map((layer) => ({ layer, color: layer.replace(/\).*$/, ")") }))
        .filter(({ color }) => isPainted(color));
      const isRing = ({ layer }: { layer: string }) =>
        / 0px 0px 0px \S+$/.test(layer);
      checkColors(
        layers.filter(isRing).map(({ color }) => color),
        element,
      );
      shadow =
        layers
          .filter((layer) => !isRing(layer))
          .map(({ layer }) => layer)
          .join(", ") || "none";
    }
    if (shadow !== "none" && !isToken("shadow", shadow))
      report("shadow", shadow, element);
  };

  const checkSvg = (svg: Element) => {
    const colors = [...svg.querySelectorAll("*")]
      .filter((shape) => isVisible(shape) && !shape.closest("clipPath, mask"))
      .flatMap((shape) => {
        const style = getComputedStyle(shape);
        if (shape instanceof SVGStopElement) return [style.stopColor];
        if (!(
          shape instanceof SVGGeometryElement ||
          shape instanceof SVGTextContentElement
        ))
          return [];
        const fill = shape instanceof SVGLineElement ? "none" : style.fill;
        const stroke = parseFloat(style.strokeWidth) ? style.stroke : "none";
        return [fill, stroke].filter((paint) => !paint.startsWith("url("));
      })
      .filter(isPainted);
    if (new Set(colors.map(opaque)).size === 1) checkColors(colors, svg);
  };

  for (const element of document.querySelectorAll("html, body, body *")) {
    if (element.parentElement?.closest("svg") || !isVisible(element)) continue;
    const style = getComputedStyle(element);
    checkShadow(style.boxShadow, element);
    if (style.textShadow !== "none")
      report("shadow", style.textShadow, element);
    checkColors(boxColors(element, style), element);
    checkRadii(element);
    if (element.localName === "svg") checkSvg(element);
  }

  const notes: string[] = [];
  if (belowFold.size)
    notes.push(`below the fold or scrolled out: ${[...belowFold].join(", ")}`);
  if (uncomputed.size)
    notes.push(`contrast not computed: ${[...uncomputed].join(", ")}`);
  for (const [value, element] of untokened)
    notes.push(`no token for ${value}: ${element}`);
  return { problems: [...problems], notes };
}

export const readTokens = (page: Page) =>
  page.evaluate(resolveTokens, declarations);

export async function inspectPage(
  page: Page,
  tokens: Tokens,
  { isLab }: { isLab: boolean },
) {
  await page.evaluate(axe.source);
  return page.evaluate(inspectFrame, { tokens, isLab });
}

export async function renderFrame<T>(
  browser: Browser,
  html: string,
  use: (page: Page, tokens: Tokens) => Promise<T>,
): Promise<Findings & { result: T }> {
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
    const tokens = await readTokens(page);
    await page.goto(origin);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.evaluate(addPageTools);
    return { result: await use(page, tokens), problems, notes };
  } finally {
    await context.close();
  }
}

async function checkFrame(
  browser: Browser,
  html: string,
  screenshot: string,
): Promise<Findings> {
  const { result, problems, notes } = await renderFrame(
    browser,
    html,
    async (page, tokens) => {
      await page.screenshot({ path: screenshot });
      return inspectPage(page, tokens, { isLab: false });
    },
  );
  return {
    problems: [...problems, ...result.problems],
    notes: [...notes, ...result.notes],
  };
}

export async function inBatches<T, R>(
  items: readonly T[],
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const done: R[] = [];
  for (let start = 0; start < items.length; start += framesAtOnce)
    done.push(
      ...(await Promise.all(
        items.slice(start, start + framesAtOnce).map(work),
      )),
    );
  return done;
}

const extension = ".dc.html";

export const frameStems = (dir: string) =>
  readdirSync(dir)
    .filter((file) => file.endsWith(extension))
    .map((file) => file.slice(0, -extension.length))
    .sort();

export const noFrames = (dir: string) =>
  failed(new Error(`No .dc.html frame in ${dir}`));

export const readFrame = (dir: string, stem: string) =>
  readFileSync(join(dir, stem + extension), "utf8");

export async function checkDesign(
  args: readonly string[],
  browser: Browser,
): Promise<Outcome> {
  const [folder, ...rest] = args;
  if (!folder || rest.length) return failed(new Error(usage));
  const dir = resolve(folder);
  const stems = frameStems(dir);
  if (!stems.length) return noFrames(dir);

  const screenshots = join(dir, "screenshots");
  mkdirSync(screenshots, { recursive: true });
  const checked = await inBatches(stems, async (stem) => {
    const screenshot = join(screenshots, `${stem}.png`);
    const html = readFrame(dir, stem);
    return {
      stem,
      screenshot,
      ...(await checkFrame(browser, html, screenshot)),
    };
  });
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
