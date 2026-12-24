export const sessionCookie = "__Host-bloom-session";

type CookieName = typeof sessionCookie;

export function clearCookie(name: CookieName): string {
  return `${name}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`;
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
