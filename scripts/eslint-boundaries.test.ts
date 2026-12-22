import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ESLint } from "eslint";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

const root = join(import.meta.dirname, "..");

const eslint = new ESLint({
  cwd: root,
  overrideConfig: {
    languageOptions: { parserOptions: { projectService: false } },
  },
  ruleFilter: ({ ruleId }) => ruleId.startsWith("no-restricted-"),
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

describe("feature views use only the local command/query interface", () => {
  expectBlocked("no-restricted-imports", [
    [feature, 'import Dexie from "dexie";'],
    [feature, 'import { liveQuery } from "dexie";'],
    [feature, 'import { useLiveQuery } from "dexie-react-hooks";'],
    [feature, 'import { db } from "../../local/database";'],
    [feature, 'import { v3 } from "../../local/migrations/v3";'],
  ]);
  expectAllowed([
    [feature, 'import { logPeriodDay, todayProjection } from "../../local";'],
    [feature, 'import { Button } from "../../ui/button";'],
  ]);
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
