const contentSecurityPolicy = [
  "default-src 'none'",
  "script-src 'self'",
  "worker-src 'self'",
  "connect-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "manifest-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join("; ");

const strictTransportSecurity = "max-age=63072000; includeSubDomains";

export function withSecurityHeaders(
  response: Response,
  { noStore }: { noStore: boolean },
): Response {
  const secured = new Response(response.body, response);
  secured.headers.set("Content-Security-Policy", contentSecurityPolicy);
  secured.headers.set("Strict-Transport-Security", strictTransportSecurity);
  if (noStore) {
    secured.headers.set("Cache-Control", "no-store");
  }
  return secured;
}
