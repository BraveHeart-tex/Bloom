import { webRoutes } from "@bloom/contracts/web-routes";
import { createApi } from "./api";
import { withSecurityHeaders } from "./security-headers";
import { identityStore } from "./store/identity-store";
import type { System } from "./system";

const system: System = {
  now: () => new Date(),
  randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),
  fetch: (input, init) => fetch(input, init),
};

const api = createApi(system);

function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

const appRoutes = new Set<string>(Object.values(webRoutes));

function assetRequest(request: Request): Request {
  const { pathname } = new URL(request.url);
  return appRoutes.has(pathname)
    ? new Request(new URL("/", request.url), request)
    : request;
}

export default {
  async fetch(request, env) {
    if (isApiPath(new URL(request.url).pathname)) {
      return api(request, env);
    }
    return withSecurityHeaders(await env.ASSETS.fetch(assetRequest(request)), {
      noStore: false,
    });
  },
  async scheduled(_, env) {
    await identityStore(env).sweepExpiredSessions(system.now().getTime());
  },
} satisfies ExportedHandler<Cloudflare.Env>;
