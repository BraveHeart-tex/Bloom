import { createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching";
import type { PrecacheEntry } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { isAppNavigation } from "./app-navigation.ts";

declare const self: ServiceWorkerGlobalScope & {
  readonly __WB_MANIFEST: PrecacheEntry[];
};

precacheAndRoute(self.__WB_MANIFEST);
registerRoute(
  ({ request, url, sameOrigin }) => sameOrigin && isAppNavigation(request, url),
  createHandlerBoundToURL("/index.html"),
);

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
