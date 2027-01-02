import {
  createHandlerBoundToURL,
  getCacheKeyForURL,
  precacheAndRoute,
  PrecacheStrategy,
} from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { isAppNavigation } from "./app-navigation.ts";
import type { AssetRequest, WorkerRequest } from "./worker-request.ts";

interface Asset {
  readonly url: string;
  readonly revision: string | null;
  readonly integrity: string;
}

declare const self: ServiceWorkerGlobalScope & {
  readonly __WB_MANIFEST: Asset[];
};

const assets = self.__WB_MANIFEST;
const { cacheName } = new PrecacheStrategy();

precacheAndRoute(assets);
registerRoute(
  ({ request, url, sameOrigin }) => sameOrigin && isAppNavigation(request, url),
  createHandlerBoundToURL("/index.html"),
);

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

const cacheKey = ({ url }: Asset) => getCacheKeyForURL(url) ?? url;

async function missingAssets() {
  const cache = await caches.open(cacheName);
  const cached = new Set((await cache.keys()).map(({ url }) => url));
  return assets.filter((asset) => !cached.has(cacheKey(asset)));
}

const withoutRedirect = ({ body, status, headers }: Response) =>
  new Response(body, { status, headers });

async function restore(asset: Asset) {
  const response = await fetch(asset.url, {
    cache: "reload",
    integrity: asset.integrity,
  });
  if (!response.ok) return;
  const cache = await caches.open(cacheName);
  await cache.put(cacheKey(asset), withoutRedirect(response));
}

async function hasEveryAsset(request: AssetRequest) {
  if (request === "restore-assets")
    await Promise.allSettled((await missingAssets()).map(restore));
  return (await missingAssets()).length === 0;
}

async function activateIfOnlyWindow() {
  const windows = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  if (windows.length <= 1) await self.skipWaiting();
}

self.addEventListener("message", (event) => {
  const request = event.data as WorkerRequest;
  if (request === "activate-if-only-window") {
    event.waitUntil(activateIfOnlyWindow());
    return;
  }
  const [port] = event.ports;
  event.waitUntil(
    hasEveryAsset(request)
      .catch(() => false)
      .then((isComplete) => port?.postMessage(isComplete)),
  );
});
