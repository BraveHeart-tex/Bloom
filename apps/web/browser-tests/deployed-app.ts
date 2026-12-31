import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";
import { webRoutes } from "@bloom/contracts/web-routes";
import type { BrowserContext, Page } from "@playwright/test";
import { openHarness } from "./harness-page.ts";

const nextBuild = join(
  import.meta.dirname,
  "../node_modules/.tmp/browser-tests/next-build",
);
const contentTypes: Readonly<Record<string, string>> = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};
const appRoutes = new Set<string>(Object.values(webRoutes));

async function fromNextBuild(pathname: string) {
  const path = appRoutes.has(pathname) ? "/index.html" : pathname;
  try {
    return new Response(await readFile(join(nextBuild, path)), {
      headers: { "content-type": contentTypes[extname(path)] ?? "" },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

export async function deployApp(workerURL: string) {
  const state = {
    build: "current" as "current" | "next",
    reachable: true,
    failing: new Set<string>(),
    held: new Map<string, Promise<unknown>>(),
    apiRequests: [] as string[],
  };

  async function answer(address: string) {
    const { pathname } = new URL(address, workerURL);
    if (pathname.startsWith("/api/")) {
      state.apiRequests.push(pathname);
      return Response.json({ state: "signed-out" });
    }
    await state.held.get(pathname);
    if (state.failing.has(pathname)) return new Response(null, { status: 503 });
    return state.build === "next"
      ? fromNextBuild(pathname)
      : fetch(new URL(address, workerURL));
  }

  const server = createServer((request, response) => {
    if (!state.reachable) {
      request.socket.destroy();
      return;
    }
    void answer(request.url ?? "/").then(async (reply) => {
      const headers = Object.fromEntries(reply.headers);
      delete headers["content-encoding"];
      delete headers["content-length"];
      delete headers["transfer-encoding"];
      response.writeHead(reply.status, headers);
      response.end(Buffer.from(await reply.arrayBuffer()));
    });
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "localhost", resolve);
  });
  const { port } = server.address() as AddressInfo;
  return {
    state,
    url: `http://localhost:${String(port)}`,
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  };
}

export async function keepCacheOfThisBuild(context: BrowserContext) {
  const page = await openHarness(context);
  await page.evaluate(async () => {
    const cache = await caches.open("earlier-build");
    await cache.put("/index.html", await fetch("/"));
  });
  await page.close();
}

export const workerInControl = (page: Page) =>
  page.evaluate(async () => {
    const workers = navigator.serviceWorker;
    if (!workers.controller)
      await new Promise((resolve) => {
        workers.addEventListener("controllerchange", resolve, { once: true });
      });
  });

export const nextWorkerWaiting = (page: Page) =>
  page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const worker = (await registration.update()).installing;
    if (worker)
      await new Promise<void>((resolve) => {
        worker.addEventListener("statechange", () => {
          if (worker.state === "installed") resolve();
        });
      });
    return registration.waiting !== null;
  });

export const failedInstall = (page: Page) =>
  page.evaluate(async () => {
    const registration = await navigator.serviceWorker.register(
      "/service-worker.js",
      { updateViaCache: "none" },
    );
    const worker = registration.installing;
    if (worker)
      await new Promise<void>((resolve) => {
        worker.addEventListener("statechange", () => {
          if (worker.state === "redundant") resolve();
        });
      });
    return registration.active === null && registration.waiting === null;
  });

export const askApi = (page: Page) =>
  page.evaluate(() =>
    fetch("/api/session/status", { method: "POST" }).then(
      ({ status }) => status,
      () => "unreachable",
    ),
  );

export const cachedPaths = (page: Page) =>
  page.evaluate(async () => {
    const names = await caches.keys();
    const requests = await Promise.all(
      names.map(async (name) => (await caches.open(name)).keys()),
    );
    return requests.flat().map(({ url }) => new URL(url).pathname);
  });

export const loseCachedFiles = (page: Page, paths: readonly string[]) =>
  page.evaluate(async (lost) => {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys())
        if (lost.includes(new URL(request.url).pathname))
          await cache.delete(request);
    }
  }, paths);

export const askToRestore = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = ({ data }) => {
          resolve(data);
        };
        navigator.serviceWorker.controller?.postMessage("restore-assets", [
          port2,
        ]);
      }),
  );

export const resumeApp = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
