import { webRoutes } from "@bloom/contracts/web-routes";
import { expect, test } from "vitest";
import { isAppNavigation } from "./app-navigation.ts";

const url = (path: string) => new URL(path, "https://bloom.example");

test.each([...Object.values(webRoutes), "/?sign-in=failed"])(
  "a navigation to %s opens the shell",
  (path) => {
    expect(isAppNavigation({ mode: "navigate" }, url(path))).toBe(true);
  },
);

test.each([
  "/api",
  "/api/auth/start",
  "/api/auth/callback?code=synthetic",
  "/api/session/status",
  "/api/push/subscribe",
  "/calendar/2026-12-24",
  "/no-such-page",
])("a navigation to %s stays on the network", (path) => {
  expect(isAppNavigation({ mode: "navigate" }, url(path))).toBe(false);
});

test("a request that is no navigation never gets the shell", () => {
  expect(isAppNavigation({ mode: "cors" }, url("/calendar"))).toBe(false);
});
