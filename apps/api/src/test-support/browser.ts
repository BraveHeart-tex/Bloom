import { exports } from "cloudflare:workers";

export const origin = "https://bloom.example";

let clients = 0;

export function browser() {
  const cookies = new Map<string, string>();
  const address = `client-${String(++clients)}`;

  async function send(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    if (!headers.has("cf-connecting-ip")) {
      headers.set("cf-connecting-ip", address);
    }
    if (cookies.size > 0) {
      headers.set(
        "cookie",
        [...cookies].map(([name, value]) => `${name}=${value}`).join("; "),
      );
    }
    const response = await exports.default.fetch(`${origin}${path}`, {
      ...init,
      headers,
      redirect: "manual",
    });
    for (const line of response.headers.getSetCookie()) {
      const [, name = "", value = ""] = /^([^=]+)=([^;]*)/.exec(line) ?? [];
      if (value === "") cookies.delete(name);
      else cookies.set(name, value);
    }
    return response;
  }

  return {
    cookies,
    get: (path: string) => send(path),
    post: (path: string, body = "{}", headers: Record<string, string> = {}) =>
      send(path, {
        method: "POST",
        body,
        headers: { origin, "content-type": "application/json", ...headers },
      }),
  };
}
