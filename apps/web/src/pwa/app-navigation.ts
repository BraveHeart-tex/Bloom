import { webRoutes } from "@bloom/contracts/web-routes";

const appRoutes = new Set<string>(Object.values(webRoutes));

export function isAppNavigation(
  { mode }: Pick<Request, "mode">,
  { pathname }: Pick<URL, "pathname">,
): boolean {
  return mode === "navigate" && appRoutes.has(pathname);
}
