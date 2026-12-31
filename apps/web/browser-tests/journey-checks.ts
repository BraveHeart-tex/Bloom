import type { BrowserContext, Locator, Page } from "@playwright/test";
import axe from "axe-core";
import { testAccountId } from "../src/local/test-support/account-stores";
import {
  describeViolations,
  outsideFocusGuards,
} from "../src/test-support/describe-violations";
import { findMotion, findSmallTargets } from "./page-checks.ts";

const months = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
const calendarDate = new RegExp(
  [
    String.raw`(?<!\d)\d{4}([-/.]?)\d{2}\1\d{2}(?!\d)`,
    String.raw`(?<!\d)\d{1,2}[-/.]\d{1,2}[-/.]\d{4}(?!\d)`,
    String.raw`\b${months}\W+\d{1,2}\b`,
    String.raw`\b\d{1,2}\W+${months}\b`,
  ].join("|"),
  "i",
);

function privateValueIn(text: string) {
  if (text.includes(testAccountId)) return "account ID";
  return calendarDate.test(text) ? "calendar date" : undefined;
}

const refusedStyle = {
  console: /^Refused to apply a stylesheet/,
  csp: /^style-src-elem blocked inline$/,
};

const failedRequest = /^(Failed to load resource|Cannot load) ?/;

function reportFromPage() {
  const { report } = window as unknown as {
    report: (kind: "title" | "csp", text: string) => Promise<void>;
  };
  let title = "";
  new MutationObserver(() => {
    if (document.title === title) return;
    title = document.title;
    void report("title", title);
  }).observe(document, { childList: true, characterData: true, subtree: true });
  document.addEventListener(
    "securitypolicyviolation",
    ({ effectiveDirective, blockedURI }) => {
      void report("csp", `${effectiveDirective} blocked ${blockedURI}`);
    },
  );
}

export async function watchJourney(
  context: BrowserContext,
  baseURL: string | undefined,
) {
  const { host: ownHost } = new URL(baseURL ?? "");
  const problems = new Set<string>();
  const playwrightStyleRefusals = { console: 0, csp: 0 };
  const isPlaywrightStyle = (kind: "console" | "csp", text: string) => {
    if (!playwrightStyleRefusals[kind] || !refusedStyle[kind].test(text))
      return false;
    playwrightStyleRefusals[kind] -= 1;
    return true;
  };
  let offline = false;
  const checkPrivacy = (place: string, text: string) => {
    const found = privateValueIn(text);
    if (found) problems.add(`${found} in a ${place}: ${text}`);
  };
  const checkDestination = (address: string) => {
    const { protocol, host } = new URL(address);
    if (/^(http|ws)s?:$/.test(protocol) && host !== ownHost)
      problems.add(`request left the origin: ${address}`);
  };
  const watchPage = (page: Page) => {
    page.on("websocket", (socket) => {
      checkDestination(socket.url());
    });
    page.on("framenavigated", (frame) => {
      if (!/^https?:/.test(frame.url())) return;
      const { pathname, search, hash } = new URL(frame.url());
      checkPrivacy("visited URL", decodeURIComponent(pathname + search + hash));
    });
  };

  context.pages().forEach(watchPage);
  context.on("page", watchPage);
  context.on("request", (request) => {
    checkDestination(request.url());
  });
  context.on("console", (message) => {
    if (
      message.type() === "error" &&
      !(offline && failedRequest.test(message.text())) &&
      !isPlaywrightStyle("console", message.text())
    )
      problems.add(`console error: ${message.text()}`);
  });
  context.on("weberror", (webError) => {
    problems.add(`uncaught error: ${String(webError.error())}`);
  });
  await context.exposeFunction(
    "report",
    (kind: "title" | "csp", text: string) => {
      if (kind === "title") checkPrivacy("page title", text);
      else if (!isPlaywrightStyle("csp", text))
        problems.add(`CSP violation: ${text}`);
    },
  );
  await context.addInitScript(reportFromPage);

  return {
    problems,
    goOffline: async () => {
      offline = true;
      await context.setOffline(true);
    },
    checkPage: async (page: Page) => {
      if (!(await page.evaluate(() => Reflect.has(window, "axe"))))
        await page.evaluate(axe.source);
      const { violations } = await page.evaluate(
        (context) =>
          (window as unknown as { axe: typeof axe }).axe.run(context),
        outsideFocusGuards,
      );
      const found = [
        ...describeViolations(violations).map(
          (text) => `accessibility: ${text}`,
        ),
        ...(await findSmallTargets(page)),
        ...(await findMotion(page)),
      ];
      if (playwrightStyleRefusals.console || playwrightStyleRefusals.csp)
        found.push(
          "Playwright no longer adds the inline style that journey-checks.ts discounts per screenshot",
        );
      found.forEach((problem) => problems.add(problem));
      return found;
    },
    screenshot: (target: Page | Locator, path?: string) => {
      playwrightStyleRefusals.console += 1;
      playwrightStyleRefusals.csp += 1;
      return target.screenshot({
        animations: "disabled",
        ...(path && { path }),
      });
    },
  };
}

export type JourneyChecks = Awaited<ReturnType<typeof watchJourney>>;
