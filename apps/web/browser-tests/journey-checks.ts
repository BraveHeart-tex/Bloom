import type { BrowserContext, Page } from "@playwright/test";
import axe from "axe-core";
import { testAccountId } from "../src/local/test-support/account-stores";
import { describeViolations } from "../src/test-support/describe-violations";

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
    if (message.type() === "error")
      problems.add(`console error: ${message.text()}`);
  });
  context.on("weberror", (webError) => {
    problems.add(`uncaught error: ${String(webError.error())}`);
  });
  await context.exposeFunction(
    "report",
    (kind: "title" | "csp", text: string) => {
      if (kind === "title") checkPrivacy("page title", text);
      else problems.add(`CSP violation: ${text}`);
    },
  );
  await context.addInitScript(reportFromPage);

  return async (finalPage: Page) => {
    await finalPage.evaluate(axe.source);
    const { violations } = await finalPage.evaluate(() =>
      (window as unknown as { axe: typeof axe }).axe.run(),
    );
    return [
      ...problems,
      ...describeViolations(violations).map((text) => `accessibility: ${text}`),
    ];
  };
}
