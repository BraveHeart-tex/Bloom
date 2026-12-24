const attributes = "Path=/; Secure; HttpOnly; SameSite=Lax";

export const signInCookie = "__Host-bloom-sign-in";
export const sessionCookie = "__Host-bloom-session";

type CookieName = typeof signInCookie | typeof sessionCookie;

export function setCookie(
  name: CookieName,
  value: string,
  maxAgeSeconds: number,
): string {
  return `${name}=${value}; ${attributes}; Max-Age=${String(maxAgeSeconds)}`;
}

export function clearCookie(name: CookieName): string {
  return setCookie(name, "", 0);
}

export function readCookie(
  request: Request,
  name: CookieName,
): string | undefined {
  const prefix = `${name}=`;
  const pair = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  const value = pair?.slice(prefix.length);
  return value === "" ? undefined : value;
}
