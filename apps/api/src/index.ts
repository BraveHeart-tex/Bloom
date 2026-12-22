import { withSecurityHeaders } from "./security-headers";

function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

export default {
  async fetch(request, env) {
    if (isApiPath(new URL(request.url).pathname)) {
      return withSecurityHeaders(new Response(null, { status: 404 }), {
        noStore: true,
      });
    }
    return withSecurityHeaders(await env.ASSETS.fetch(request), {
      noStore: false,
    });
  },
} satisfies ExportedHandler<Cloudflare.Env>;
