import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { ESLint } from "eslint";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

const root = join(import.meta.dirname, "..");

const eslint = new ESLint({
  cwd: root,
  overrideConfig: {
    languageOptions: { parserOptions: { projectService: false } },
  },
  ruleFilter: ({ ruleId }) =>
    ruleId.startsWith("no-restricted-") ||
    ruleId === "no-console" ||
    ruleId === "bloom/bounded-tests" ||
    ruleId.startsWith("vitest/") ||
    ruleId.startsWith("react-hooks/"),
});

beforeAll(async () => {
  await eslint.lintText("export {};\n", {
    filePath: join(root, "packages/domain/src/index.ts"),
  });
});

async function violations(path: string, source: string): Promise<string[]> {
  const [result] = await eslint.lintText(source, {
    filePath: join(root, path),
    warnIgnored: true,
  });
  if (result === undefined) {
    throw new Error(`no lint result for ${path}`);
  }
  return result.messages.map((message) => message.ruleId ?? message.message);
}

type Case = readonly [path: string, source: string];

function expectBlocked(rule: string, cases: readonly Case[]) {
  test.each(cases)("%s rejects %s", async (path, source) => {
    expect(await violations(path, source)).toContain(rule);
  });
}

function expectAllowed(cases: readonly Case[]) {
  test.each(cases)("%s allows %s", async (path, source) => {
    expect(await violations(path, source)).toEqual([]);
  });
}

const domain = "packages/domain/src/cycles/summary.ts";
const domainTest = "packages/domain/src/cycles/summary.test.ts";

describe("domain imports no React, Dexie, browser, network, transport schema or SDK", () => {
  expectBlocked("no-restricted-imports", [
    [domain, 'import { useState } from "react";'],
    [domain, 'import "react-dom/client";'],
    [domain, 'import Dexie from "dexie";'],
    [domain, 'import { z } from "zod";'],
    [domain, 'export * from "@bloom/contracts";'],
    [domain, 'import { getMessaging } from "firebase/messaging";'],
    [domain, 'import type { D1Database } from "@cloudflare/workers-types";'],
    [domain, 'import { request } from "node:https";'],
    [domainTest, 'import { render } from "@testing-library/react";'],
  ]);
  expectBlocked("no-restricted-globals", [
    [domain, 'export const load = () => fetch("/x");'],
    [domain, 'export const key = () => localStorage.getItem("x");'],
    [domain, "export const db = () => indexedDB.open('x');"],
    [domain, "export const lang = () => navigator.language;"],
  ]);
  expectBlocked("no-restricted-syntax", [
    [domain, 'export const load = () => import("dexie");'],
  ]);
  expectAllowed([
    [domain, 'import { Temporal } from "temporal-polyfill";'],
    [domain, 'import { addDays } from "../calendar-date";'],
    [
      domainTest,
      'import * as fc from "fast-check";\nimport { test } from "vitest";',
    ],
    [
      domainTest,
      'import { Temporal } from "temporal-polyfill/implementation";',
    ],
  ]);
});

describe("domain code does no Date parsing or millisecond date arithmetic", () => {
  expectBlocked("no-restricted-globals", [
    [domain, 'export const start = new Date("2026-03-01");'],
    [domain, 'export const start = Date.parse("2026-03-01");'],
    [domain, "export const now = Date.now();"],
  ]);
  expectBlocked("no-restricted-syntax", [
    [
      domain,
      "export const gap = (a: { getTime(): number }, b: { getTime(): number }) => a.getTime() - b.getTime();",
    ],
    [
      domain,
      "export const gap = (a: { valueOf(): number }, b: number) => b - a.valueOf();",
    ],
  ]);
  expectAllowed([
    [domainTest, "export const min = Date.UTC(1971, 0, 1);"],
    [
      "packages/domain/src/test-support/clock.ts",
      "export const at = new Date(0).getTime() - 1;",
    ],
  ]);
});

const api = "apps/api/src/reminders/lifecycle.ts";

describe("the API imports only @bloom/contracts from the workspace", () => {
  expectBlocked("no-restricted-imports", [
    [api, 'import { addDays } from "@bloom/domain";'],
    [api, 'import { plan } from "@bloom/domain/reminders";'],
    [api, 'import { db } from "@bloom/web/local";'],
    [api, 'import { addDays } from "../../../../packages/domain/src";'],
    [api, 'import { db } from "../../../web/src/local";'],
    [api, 'import { exportBackup } from "../../../web/src/backup";'],
  ]);
  expectAllowed([
    [api, 'import { schedule } from "@bloom/contracts";'],
    [api, 'import { schedule } from "@bloom/contracts/reminders";'],
    [api, 'import { session } from "../auth/session";'],
  ]);
});

const feature = "apps/web/src/features/today/today-view.tsx";
const appShell = "apps/web/src/app.tsx";
const backup = "apps/web/src/backup/restore.ts";
const reminders = "apps/web/src/reminders/coordinator.ts";

describe("ADR 0011: Dexie and local/ internals are used only inside apps/web/src/local/", () => {
  expectBlocked("no-restricted-imports", [
    [feature, 'import Dexie from "dexie";'],
    [feature, 'import { liveQuery } from "dexie";'],
    [feature, 'import { useLiveQuery } from "dexie-react-hooks";'],
    [feature, 'import { db } from "../../local/database";'],
    [feature, 'import { v3 } from "../../local/migrations/v3";'],
    [appShell, 'import Dexie from "dexie";'],
    [appShell, 'import { openDatabases } from "./local/databases";'],
    [backup, 'import { Dexie } from "dexie";'],
    [backup, 'import { exportDB } from "dexie-export-import";'],
    [backup, 'import { openDatabases } from "../local/databases";'],
    [reminders, 'import Dexie from "dexie";'],
    [reminders, 'import { run } from "../local/runner";'],
  ]);
  expectAllowed([
    [feature, 'import { logPeriodDay, todayProjection } from "../../local";'],
    [feature, 'import { Button } from "../../ui/button";'],
    [appShell, 'import { openLocalStore } from "./local";'],
    [backup, 'import { restore } from "../local";'],
    [
      "apps/web/src/local/databases.ts",
      'import Dexie from "dexie";\nimport { liveQuery } from "dexie";',
    ],
    [
      "apps/web/src/local/period-commands.ts",
      'import { openDatabases } from "./databases";\nimport { run } from "./runner";',
    ],
  ]);
});

const clockAndRandomness = [
  "export const now = Date.now();",
  "export const roll = Math.random();",
  "export const id = crypto.randomUUID();",
  "export const id = globalThis.crypto.randomUUID();",
  "export const bytes = crypto.getRandomValues(new Uint8Array(16));",
  "export const started = performance.now();",
];
const dateConstruction = [
  "export const today = new Date();",
  'export const start = new Date("2026-03-01");',
  "export const stamp = Date();",
];
const appModules = [
  "apps/web/src/local/period-commands.ts",
  "apps/api/src/reminders/lifecycle.ts",
  "apps/web/src/local/period-commands.test.ts",
];
const cases = (paths: readonly string[], sources: readonly string[]) =>
  paths.flatMap((path) => sources.map((source): Case => [path, source]));

describe("ADR 0011: the real clock and randomness are read only in the composition roots", () => {
  expectBlocked(
    "no-restricted-properties",
    cases(appModules, clockAndRandomness),
  );
  expectBlocked("no-restricted-syntax", cases(appModules, dateConstruction));
  expectAllowed([
    ...cases(
      ["apps/web/src/local/local-store.ts", "apps/api/src/index.ts"],
      [...clockAndRandomness, ...dateConstruction],
    ),
    [
      "apps/web/src/local/period-commands.ts",
      "export const id = (newId: () => string) => newId();",
    ],
  ]);
});

describe("ADR 0011: no console in apps/ or packages/ until a metrics helper exists", () => {
  const log = 'console.log("x");';
  expectBlocked("no-console", [
    [feature, log],
    ["apps/api/src/index.ts", 'console.error("x");'],
    ["apps/web/src/local/period-commands.test.ts", log],
    [domain, log],
    ["packages/contracts/src/index.ts", 'console.warn("x");'],
  ]);
  expectAllowed([
    ["scripts/pr-wait.ts", log],
    ["scripts/lib/cli.ts", 'console.error("x");'],
  ]);
});

describe("tests cannot be skipped, focused, assertion-free or conditional", () => {
  const header =
    'import { beforeAll, describe, expect, test } from "vitest";\n';
  const fixture = (body: string): Case => [domainTest, header + body];
  expectBlocked("vitest/no-disabled-tests", [
    fixture('test.skip("a", () => { expect(1).toBe(1); });'),
    fixture(
      'describe.skip("a", () => { test("b", () => { expect(1).toBe(1); }); });',
    ),
  ]);
  expectBlocked("vitest/no-focused-tests", [
    fixture('test.only("a", () => { expect(1).toBe(1); });'),
    fixture(
      'describe.only("a", () => { test("b", () => { expect(1).toBe(1); }); });',
    ),
  ]);
  expectBlocked("vitest/expect-expect", [
    fixture('test("a", () => { const value = 1; void value; });'),
    fixture('test("a", async () => { await Promise.resolve(); });'),
  ]);
  expectBlocked("vitest/valid-expect", [
    fixture('test("a", () => { expect(1); });'),
    fixture('test("a", () => { expect(1, "why", "extra").toBe(1); });'),
  ]);
  expectBlocked("vitest/no-conditional-expect", [
    fixture(
      'test("a", () => { const n = Number("1"); if (n > 0) { expect(n).toBe(1); } });',
    ),
  ]);
  expectBlocked("vitest/no-identical-title", [
    fixture(
      'test("a", () => { expect(1).toBe(1); });\ntest("a", () => { expect(2).toBe(2); });',
    ),
  ]);
  expectBlocked("vitest/no-standalone-expect", [
    fixture('describe("a", () => { expect(1).toBe(1); });'),
  ]);
  expectAllowed([
    fixture('test("a", () => { expectBlocked("no-console", []); });'),
    fixture('test("a", () => { expectAllowed([]); });'),
    fixture(
      'test("a", () => { expectTypeOf<number>().toEqualTypeOf<number>(); });',
    ),
    fixture('test("a", () => { expect(1, "why").toBe(1); });'),
  ]);
});

describe("ADR 0011: a switch on a result's kind handles every member, with no default standing in", () => {
  const typed = new ESLint({
    cwd: root,
    ruleFilter: ({ ruleId }) =>
      ruleId === "@typescript-eslint/switch-exhaustiveness-check",
  });
  const path = join(root, "apps/web/src/local/results.ts");
  const results = readFileSync(path, "utf8");
  const label = (branches: string) => `${results}
export function label(result: CommandResult<number>): string {
  switch (result.kind) {
    case "committed":
      return "saved";
    case "invalid":
      return "invalid";
    case "conflict":
      return "conflict";
    case "resolution-required":
      return "resolve";
    case "fenced":
      return "fenced";
${branches}
  }
}
`;
  const switchViolations = async (source: string) => {
    const [result] = await typed.lintText(source, { filePath: path });
    return result?.messages.map((message) => message.ruleId);
  };

  beforeAll(async () => {
    await switchViolations("export {};\n");
  });

  test("a default branch that hides storage-failed is rejected", async () => {
    expect(
      await switchViolations(label('    default:\n      return "other";')),
    ).toEqual(["@typescript-eslint/switch-exhaustiveness-check"]);
  });

  test("a switch that names storage-failed is allowed", async () => {
    expect(
      await switchViolations(
        label('    case "storage-failed":\n      return "storage";'),
      ),
    ).toEqual([]);
  });
});

describe("only apps/web/src/reminders/ uses reminder-instruction contracts and FCM", () => {
  expectBlocked("no-restricted-imports", [
    [feature, 'import { instruction } from "@bloom/contracts/reminders";'],
    [
      "apps/web/src/app/routes.tsx",
      'import { getToken } from "firebase/messaging";',
    ],
    [
      "apps/web/src/local/commands.ts",
      'import { send } from "../reminders/fcm-adapter";',
    ],
    [
      "apps/web/src/settings.ts",
      'import { instruction } from "../../../packages/contracts/src/reminders";',
    ],
  ]);
  expectAllowed([
    [
      "apps/web/src/app/routes.tsx",
      'import { reconcile } from "../reminders";',
    ],
    [
      "apps/web/src/reminders/coordinator.ts",
      'import { instruction } from "@bloom/contracts/reminders";\nimport { getToken } from "firebase/messaging";\nimport { send } from "./fcm/adapter";',
    ],
  ]);
});

describe("tests wait on no real time, network, retry or process outside tooling", () => {
  const appTest = "apps/web/src/local/runner.test.ts";
  const toolingTest = "scripts/pr-wait.test.ts";
  const browserSpec = "apps/web/browser-tests/today.spec.ts";
  const testSupport = "apps/web/src/local/test-support/clock.ts";
  expectBlocked("bloom/bounded-tests", [
    [appTest, "await new Promise((resolve) => setTimeout(resolve, 50));"],
    [toolingTest, "const timer = setInterval(() => undefined, 10);"],
    [
      testSupport,
      "export const later = () => globalThis.setTimeout(() => 1, 5);",
    ],
    [appTest, 'import { setTimeout as sleep } from "node:timers/promises";'],
    [appTest, "await vi.waitFor(() => ready());"],
    [browserSpec, "await page.waitForTimeout(500);"],
    [toolingTest, 'await fetch("https://example.com");'],
    [appTest, 'import { request } from "node:https";'],
    [appTest, 'import { execFileSync } from "node:child_process";'],
    [testSupport, 'const { spawn } = await import("node:child_process");'],
    [appTest, 'test("x", { retry: 2 }, () => { expect(1).toBe(1); });'],
    [appTest, "test.describe.configure({ retries: 1 });"],
  ]);
  expectAllowed([
    [toolingTest, 'import { execFileSync } from "node:child_process";'],
    [toolingTest, 'const fetch = (path: string) => path;\nfetch("/x");'],
    ["tests/worker.test.ts", 'const page = await server.fetch("/");'],
    [appTest, "const policy = plan({ retry: 2 });"],
    [appTest, "vi.useFakeTimers();"],
    ["scripts/pr-wait.ts", "setTimeout(() => undefined, 10);"],
  ]);
});

describe("apps/web components follow the Rules of Hooks", () => {
  const component = "apps/web/src/today/today-screen.tsx";
  expectBlocked("react-hooks/rules-of-hooks", [
    [
      component,
      'import { useState } from "react";\nexport function Today({ open }: { open: boolean }) {\n  if (open) {\n    const [count] = useState(0);\n    return <p>{count}</p>;\n  }\n  return null;\n}',
    ],
  ]);
  expectBlocked("react-hooks/exhaustive-deps", [
    [
      component,
      'import { useEffect } from "react";\nexport function Today({ day }: { day: string }) {\n  useEffect(() => {\n    document.title = day;\n  }, []);\n  return null;\n}',
    ],
  ]);
  expectAllowed([
    [
      component,
      'import { useState } from "react";\nexport function Today({ open }: { open: boolean }) {\n  const [count] = useState(0);\n  return open ? <p>{count}</p> : null;\n}',
    ],
  ]);
});

describe("pnpm lint skips other sessions' git worktrees, which CI never sees", () => {
  const worktrees = join(root, ".claude/worktrees");
  let fixture: string;
  beforeAll(() => {
    mkdirSync(worktrees, { recursive: true });
    fixture = mkdtempSync(join(worktrees, "lint-fixture-"));
    writeFileSync(join(fixture, "stray.ts"), "export const stray = 1;\n");
  });
  afterAll(() => {
    rmSync(fixture, { recursive: true, force: true });
  });

  test("a worktree folder holds no lintable file", async () => {
    await expect(eslint.lintFiles([fixture])).rejects.toThrow(/are ignored/);
  });
});
