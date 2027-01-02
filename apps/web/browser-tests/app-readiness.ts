import type { BrowserContext, Page } from "@playwright/test";
import { openHarness } from "./harness-page.ts";

declare global {
  interface Window {
    appActivity: {
      readonly unfinished: Set<{ readonly name: string }>;
      sent: number;
      received: number;
      awaited: number;
      readonly setTimeout: typeof window.setTimeout;
      readonly clearTimeout: typeof window.clearTimeout;
      readonly requestAnimationFrame: typeof window.requestAnimationFrame;
    };
  }
}

const mostNavigations = 5;

const recordActivity = () => {
  const unfinished = new Set<{ readonly name: string }>();
  const activity = {
    unfinished,
    sent: 0,
    received: 0,
    awaited: 0,
    setTimeout: window.setTimeout.bind(window),
    clearTimeout: window.clearTimeout.bind(window),
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
  };
  window.appActivity = activity;

  const begin = (name: string) => {
    const work = { name };
    unfinished.add(work);
    return () => {
      unfinished.delete(work);
    };
  };
  const afterCall = (
    owner: object,
    method: string,
    use: (result: never, args: readonly unknown[]) => void,
  ) => {
    const native = Reflect.get(owner, method) as (...args: unknown[]) => never;
    Object.defineProperty(owner, method, {
      configurable: true,
      writable: true,
      value(this: unknown, ...args: unknown[]) {
        const result = native.apply(this, args);
        use(result, args);
        return result;
      },
    });
  };

  afterCall(window, "fetch", (answer: Promise<Response>, [input]) => {
    const url = input instanceof Request ? input.url : String(input);
    const end = begin(`the request ${url}`);
    void answer
      .then((response) => response.clone().arrayBuffer())
      .then(end, end);
  });
  afterCall(IDBFactory.prototype, "open", (request: IDBOpenDBRequest) => {
    const end = begin("a database to open");
    request.addEventListener("success", end);
    request.addEventListener("error", end);
  });
  afterCall(IDBFactory.prototype, "databases", (listed: Promise<unknown>) => {
    const end = begin("the list of databases");
    void listed.then(end, end);
  });
  afterCall(
    IDBDatabase.prototype,
    "transaction",
    (transaction: IDBTransaction) => {
      const stores = [...transaction.objectStoreNames].join(", ");
      const end = begin(`a ${transaction.mode} transaction on ${stores}`);
      transaction.addEventListener("complete", end);
      transaction.addEventListener("abort", end);
    },
  );

  window.BroadcastChannel = class extends BroadcastChannel {
    constructor(name: string) {
      super(name);
      this.addEventListener("message", () => {
        activity.received += 1;
      });
    }
    override postMessage(message: unknown) {
      activity.sent += 1;
      super.postMessage(message);
    }
  };

  window.MessageChannel = class extends MessageChannel {
    constructor() {
      super();
      for (const [from, to] of [
        [this.port1, this.port2],
        [this.port2, this.port1],
      ] as const) {
        const undelivered: (() => void)[] = [];
        to.addEventListener("message", () => undelivered.shift()?.());
        afterCall(from, "postMessage", () => {
          undelivered.push(begin("the app's scheduled work"));
        });
      }
    }
  };

  window.navigation.addEventListener("navigate", ({ destination }) => {
    if (!destination.sameDocument)
      begin(`the navigation to ${destination.url}`);
  });
};

export function recordAppActivity(context: BrowserContext) {
  return context.addInitScript(recordActivity);
}

const waitUntilReady = (page: Page, limit: number) =>
  page.evaluate(async (limit) => {
    const turnsToRenderAndReadAgain = 3;
    const { appActivity: activity } = window;
    const seen = { changes: 0, limit: false };
    const reached = Promise.withResolvers<undefined>();
    const timer = activity.setTimeout(() => {
      seen.limit = true;
      reached.resolve(undefined);
    }, limit);
    const observer = new MutationObserver(() => {
      seen.changes += 1;
    });
    observer.observe(document, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
    const unfinished = () => [
      ...(document.readyState === "complete" ? [] : ["the page to load"]),
      ...(document.fonts.status === "loaded" ? [] : ["the fonts"]),
      ...(activity.received < activity.awaited
        ? ["a change made in another tab"]
        : []),
      ...[...activity.unfinished].map(({ name }) => name),
    ];
    try {
      let idleTurns = 0;
      while (idleTurns < turnsToRenderAndReadAgain) {
        const { changes } = seen;
        const turn = new Promise((next) => {
          activity.setTimeout(() => activity.requestAnimationFrame(next), 0);
        });
        await Promise.race([turn, reached.promise]);
        const waiting = unfinished();
        if (changes !== seen.changes)
          waiting.push("the screen to stop changing");
        idleTurns = waiting.length ? 0 : idleTurns + 1;
        if (waiting.length && seen.limit)
          throw new Error(
            `the app was not ready within ${String(limit)} ms, waiting for ${waiting.join("; ")}`,
          );
      }
    } finally {
      activity.clearTimeout(timer);
      observer.disconnect();
    }
  }, limit);

export async function settle(page: Page, limit: number) {
  for (let navigations = 0; ; navigations += 1)
    try {
      await waitUntilReady(page, limit);
      return;
    } catch (error) {
      const navigated = String(error).includes("context was destroyed");
      if (!navigated || navigations === mostNavigations) throw error;
    }
}

export async function changeElsewhere(
  page: Page,
  limit: number,
  change: (harness: Page) => Promise<void>,
) {
  const harness = await openHarness(page.context());
  try {
    await change(harness);
    const sent = await harness.evaluate(() => window.appActivity.sent);
    if (!sent) throw new Error("the other tab announced no change");
    await page.evaluate((sent) => {
      window.appActivity.awaited += sent;
    }, sent);
    await settle(page, limit);
  } finally {
    await harness.close();
  }
}
