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
    ruleId.startsWith("react-hooks/") ||
    ruleId.startsWith("jsx-a11y/"),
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

const cases = (paths: readonly string[], sources: readonly string[]) =>
  paths.flatMap((path) => sources.map((source): Case => [path, source]));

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
const shellTest = "apps/web/src/app/app.test.tsx";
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
    [shellTest, 'import Dexie from "dexie";'],
    [shellTest, 'import { openControlDatabase } from "../local/databases";'],
    [shellTest, 'import { v1 } from "../local/test-support/../migrations/v1";'],
    [
      appShell,
      'import { freshStorage } from "./local/test-support/fake-indexeddb";',
    ],
    [reminders, 'import Dexie from "dexie";'],
    [reminders, 'import { run } from "../local/runner";'],
  ]);
  expectAllowed([
    [feature, 'import { logPeriodDay, todayProjection } from "../../local";'],
    [feature, 'import { Button } from "../../ui/button";'],
    [appShell, 'import { openLocalStore } from "./local";'],
    [backup, 'import { restore } from "../local";'],
    [
      shellTest,
      'import { freshStorage } from "../local/test-support/fake-indexeddb";',
    ],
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

const lab = "apps/web/lab/shell-frame.tsx";

describe("apps/web/src/ never imports the design lab, which follows the web boundaries", () => {
  expectBlocked("no-restricted-imports", [
    ...cases(
      [appShell, shellTest, "apps/web/src/local/runner.ts", reminders],
      [
        'import { showLab } from "../../lab/lab.tsx";',
        'import { tickets } from "../lab/registry";',
      ],
    ),
    [lab, 'import Dexie from "dexie";'],
    [lab, 'import { run } from "../src/local/runner";'],
    [lab, 'import { expect } from "vitest";'],
  ]);
  expectAllowed([
    [lab, 'import type { AccountSession } from "../src/local";'],
    [lab, 'import { Today } from "../src/app/today.tsx";'],
  ]);
});

describe("shipped web code imports no test packages or test-support modules", () => {
  const testCode = [
    'import { render } from "@testing-library/react";',
    'import { test } from "@playwright/test";',
    'import axe from "axe-core";',
    'import "fake-indexeddb/auto";',
    'import * as fc from "fast-check";',
    'import { JSDOM } from "jsdom";',
    'import { expect } from "vitest";',
    'import { builtinEnvironments } from "vitest/runtime";',
    'import { day } from "@bloom/domain/test-support/calendar-dates";',
    'import { helper } from "./test-support/helper.ts";',
    'export * from "../../test-support/helper";',
  ];
  expectBlocked(
    "no-restricted-imports",
    cases(
      [feature, appShell, "apps/web/src/local/period-commands.ts", reminders],
      testCode,
    ),
  );
  expectAllowed(
    cases(
      [
        "apps/web/src/features/today/today.test.ts",
        "apps/web/src/app.test.tsx",
        "apps/web/src/test-support/render-component.ts",
        "apps/web/src/local/period-commands.test.ts",
        "apps/web/src/local/test-support/account-stores.ts",
        "apps/web/src/reminders/coordinator.test.ts",
        "apps/web/browser-tests/harness/main.ts",
      ],
      testCode,
    ),
  );
});

describe("web tests keep the import rules of the area they test", () => {
  const dexie = 'import Dexie from "dexie";';
  const localInternal = 'import { openDatabases } from "../local/databases";';
  const firebase = 'import { getMessaging } from "firebase/messaging";';
  expectBlocked("no-restricted-imports", [
    ...cases(
      [
        "apps/web/src/features/today/today.test.ts",
        "apps/web/src/features/today/today-view.test.tsx",
        "apps/web/src/test-support/render-component.ts",
      ],
      [dexie, localInternal, firebase],
    ),
    ...cases(
      ["apps/web/src/reminders/coordinator.test.ts"],
      [dexie, localInternal],
    ),
    ["apps/web/src/local/period-commands.test.ts", firebase],
  ]);
});

const clockAndRandomness = [
  "export const now = Date.now();",
  "export const roll = Math.random();",
  "export const id = crypto.randomUUID();",
  "export const id = globalThis.crypto.randomUUID();",
  "export const bytes = crypto.getRandomValues(new Uint8Array(16));",
  "export const started = performance.now();",
  "export const zone = Temporal.Now.timeZoneId();",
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
  "apps/web/src/features/today/today-view.tsx",
  "apps/web/src/api/client.ts",
  "apps/web/src/pwa/service-worker.ts",
  "apps/web/browser-tests/today.spec.ts",
];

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

const storeFile = "apps/api/src/store/identity-store.ts";
const apiFiles = [
  "apps/api/src/index.ts",
  "apps/api/src/auth/session.ts",
  "apps/api/src/http/route.ts",
];

describe("ADR 0011: env.DB is read only in apps/api/src/store/", () => {
  const readsDatabase = [
    "export const db = (env: Cloudflare.Env) => env.DB;",
    'export const db = (env: Cloudflare.Env) => env["DB"];',
    "export const db = ({ DB }: Cloudflare.Env) => DB;",
    "export const db = (call: Call) => call.env.DB.prepare('SELECT 1');",
  ];
  expectBlocked(
    "no-restricted-properties",
    cases([...apiFiles, "apps/api/src/auth/session.test.ts"], readsDatabase),
  );
  expectAllowed(
    cases(
      [storeFile, "apps/api/src/store/test-support/database.ts"],
      readsDatabase,
    ),
  );
});

describe("ADR 0011: requests are read and responses built only by the route module", () => {
  const readsBody = [
    "json",
    "text",
    "formData",
    "arrayBuffer",
    "blob",
    "bytes",
  ].map(
    (method) =>
      `export const read = async (request: Request) => (await request.${method}()) as Input;`,
  );
  const otherBodyReads = [
    "export const read = (call: Call) => call.request.clone().json();",
    "export const read = (request: Request) => request.body;",
    'export const read = (request: Request) => request["json"]();',
    "export const read = ({ body }: Request) => body;",
  ];
  const buildsResponse = [
    "export const reply = () => new Response(null, { status: 404 });",
    "export const reply = () => new globalThis.Response(null);",
    "export const reply = () => Response.json({});",
    'export const reply = () => Response.redirect("/");',
  ];
  const raw = [...readsBody, ...otherBodyReads, ...buildsResponse];
  expectBlocked(
    "no-restricted-syntax",
    cases(
      ["apps/api/src/index.ts", "apps/api/src/auth/session.ts", storeFile],
      raw,
    ),
  );
  expectBlocked(
    "no-restricted-syntax",
    cases(["apps/api/src/security-headers.ts"], readsBody),
  );
  expectBlocked(
    "no-restricted-syntax",
    cases(["apps/api/src/auth/google.ts"], buildsResponse),
  );
  expectBlocked(
    "no-restricted-syntax",
    cases(
      ["apps/api/src/http/route.ts", "apps/api/src/auth/google.ts"],
      dateConstruction,
    ),
  );
  expectAllowed([
    ...cases(["apps/api/src/http/route.ts"], raw),
    [
      "apps/api/src/security-headers.ts",
      "export const secure = (response: Response) => new Response(response.body, response);",
    ],
    ...cases(["apps/api/src/auth/google.ts"], readsBody),
    ...cases(["apps/api/src/auth/session.test.ts"], raw),
    [
      "apps/api/src/auth/session.ts",
      'export const reply = (name: string) => ({ redirect: "/", name });',
    ],
  ]);
});

describe("domain code and its tests read no ambient time or randomness", () => {
  expectBlocked(
    "no-restricted-properties",
    cases(
      [domain, domainTest, "packages/domain/src/calendar-date.ts"],
      [
        "export const today = Temporal.Now.plainDateISO();",
        "export const today = globalThis.Temporal.Now.plainDateISO();",
        "export const roll = Math.random();",
        "export const started = performance.now();",
      ],
    ),
  );
  expectAllowed([
    [
      domain,
      'import { Temporal } from "temporal-polyfill";\nexport const day = Temporal.PlainDate.from("2026-03-01");',
    ],
  ]);
});

describe("a CalendarDate is made only by packages/domain/src/calendar-date.ts", () => {
  const forged = [
    'export const day = "2026-02-30" as CalendarDate;',
    'export const day = <CalendarDate>"2026-02-30";',
    'export const days = ["2026-02-30"] as CalendarDate[];',
    'export const day = "2026-02-30" as domain.CalendarDate;',
  ];
  expectBlocked(
    "no-restricted-syntax",
    cases(
      [
        "apps/web/src/features/today/today.ts",
        "apps/web/src/local/local-store.ts",
        "apps/web/src/local/period-commands.test.ts",
        "apps/web/browser-tests/today.spec.ts",
        "apps/api/src/index.ts",
        domain,
        domainTest,
        "packages/domain/src/calendar-date.test.ts",
        "packages/contracts/src/index.ts",
      ],
      forged,
    ),
  );
  expectBlocked("no-restricted-syntax", [
    [
      "packages/domain/src/calendar-date.ts",
      'export const load = () => import("dexie");',
    ],
  ]);
  expectAllowed([
    [
      "packages/domain/src/calendar-date.ts",
      "export const brand = (value: string) => value as CalendarDate;",
    ],
    [
      "apps/web/src/features/today/today.ts",
      "export const text = (day: CalendarDate) => day as string;",
    ],
  ]);
});

describe("browser storage and network are used only in the apps/web folder that owns them", () => {
  const storage = [
    'export const read = () => localStorage.getItem("x");',
    'export const read = () => window.localStorage.getItem("x");',
    'export const read = () => sessionStorage.getItem("x");',
    'export const read = () => globalThis.sessionStorage.getItem("x");',
    "export const read = () => indexedDB.databases();",
    "export const read = () => self.indexedDB.databases();",
    "export const read = () => document.cookie;",
    "export const read = () => window.document.cookie;",
  ];
  const cacheStorage = [
    "export const read = () => caches.keys();",
    "export const read = () => window.caches.keys();",
    "export const read = () => self.caches.keys();",
  ];
  const fetching = [
    'export const send = () => fetch("/x");',
    'export const send = () => window.fetch("/x");',
    'export const send = () => globalThis.fetch("/x");',
  ];
  const otherNetwork = [
    "export const send = () => new XMLHttpRequest();",
    "export const send = () => new window.XMLHttpRequest();",
    'export const send = () => new WebSocket("wss://x");',
    'export const send = () => new globalThis.WebSocket("wss://x");',
    'export const send = () => new EventSource("/x");',
    'export const send = () => new self.EventSource("/x");',
    'export const send = () => navigator.sendBeacon("/x");',
    'export const send = () => window.navigator.sendBeacon("/x");',
  ];
  const everything = [
    ...storage,
    ...cacheStorage,
    ...fetching,
    ...otherNetwork,
  ];
  const folders = [
    {
      paths: [
        "apps/web/src/local/databases.ts",
        "apps/web/src/local/local-store.ts",
      ],
      allowed: [...storage, ...cacheStorage],
    },
    { paths: ["apps/web/src/api/client.ts"], allowed: fetching },
    {
      paths: ["apps/web/src/pwa/service-worker.ts"],
      allowed: [...cacheStorage, ...fetching],
    },
    { paths: [feature, appShell, backup, reminders, lab], allowed: [] },
  ];
  const usesProperty = (source: string) =>
    /\.(?:cookie|sendBeacon)\b/.test(source);
  for (const { paths, allowed } of folders) {
    const banned = everything.filter((source) => !allowed.includes(source));
    expectBlocked(
      "no-restricted-globals",
      cases(
        paths,
        banned.filter((source) => !usesProperty(source)),
      ),
    );
    expectBlocked(
      "no-restricted-properties",
      cases(paths, banned.filter(usesProperty)),
    );
    if (allowed.length > 0) expectAllowed(cases(paths, allowed));
  }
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

  const testFiles = [
    domainTest,
    "apps/web/src/local/runner.test.ts",
    "apps/web/src/today/today.test.tsx",
    "apps/api/src/index.test.ts",
    "scripts/pr-wait.test.ts",
    "tests/worker.test.ts",
  ];
  const body = '("a", () => { expect(1).toBe(1); });';
  expectBlocked("no-restricted-syntax", [
    ...cases(
      [domainTest],
      ["test", "it", "describe"].flatMap((name) => [
        `${name}.skipIf(true)${body}`,
        `${name}.runIf(false)${body}`,
        `${name}.todo("a");`,
        `${name}.fails${body}`,
        `${name}("a", { fails: true }, () => { expect(1).toBe(1); });`,
      ]),
    ),
    ...cases(testFiles, [
      `test.concurrent.skipIf(true)${body}`,
      'test.each([1])("a", { fails: true }, (n) => { expect(n).toBe(1); });',
    ]),
  ]);
  expectAllowed([
    fixture(
      'test.each([{ fails: true }])("a", ({ fails }) => { expect(fails).toBe(true); });',
    ),
  ]);
});

describe("Playwright tests cannot be skipped, expected to fail or focused", () => {
  const spec = "apps/web/browser-tests/today.spec.ts";
  expectBlocked(
    "no-restricted-syntax",
    cases(
      [spec],
      [
        ...["skip", "fixme", "fail", "only"].flatMap((modifier) => [
          `test.${modifier}("a", async () => {});`,
          `test.describe.${modifier}("a", () => {});`,
        ]),
        'test.describe.serial.only("a", () => {});',
        'test("a", () => { test.skip(); });',
        'test("a", ({ browserName }) => { test.fixme(browserName === "webkit", "later"); });',
      ],
    ),
  );
  expectAllowed([
    [
      spec,
      'test.describe("a", () => { test("b", async ({ page }) => { await page.goto("/"); }); });',
    ],
  ]);
});

describe("tests compare no snapshots", () => {
  const spec = "apps/web/browser-tests/today.spec.ts";
  const vitestMatchers = [
    "toMatchSnapshot",
    "toMatchInlineSnapshot",
    "toMatchFileSnapshot",
    "toThrowErrorMatchingSnapshot",
    "toThrowErrorMatchingInlineSnapshot",
  ];
  const playwrightMatchers = [
    "toMatchSnapshot",
    "toMatchAriaSnapshot",
    "toHaveScreenshot",
  ];
  const using = (matchers: readonly string[]) =>
    matchers.map(
      (matcher) => `test("a", async () => { await expect(1).${matcher}(); });`,
    );
  expectBlocked("no-restricted-syntax", [
    ...cases(
      [
        domainTest,
        "apps/web/src/local/runner.test.ts",
        "scripts/pr-wait.test.ts",
        "tests/worker.test.ts",
      ],
      using(vitestMatchers),
    ),
    ...cases([spec], using(playwrightMatchers)),
  ]);
  expectAllowed([
    [
      spec,
      'test("a", async ({ page }) => { await page.screenshot({ path: "today.png" }); });',
    ],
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

describe("ADR 0011: a local command's result is read, never dropped", () => {
  const typed = new ESLint({
    cwd: root,
    ruleFilter: ({ ruleId }) => ruleId === "bloom/no-ignored-result",
  });
  const path = join(root, "apps/web/src/local/index.ts");
  const ignored = async (body: string) => {
    const [result] = await typed.lintText(
      `import type { AccountSession } from "./local-store";
import type { CommandResult } from "./results";
declare const account: AccountSession;
declare const maybe: AccountSession | undefined;
declare const ready: boolean;
declare function show(result: CommandResult<unknown>): void;
export async function view() {
  ${body}
}
`,
      { filePath: path },
    );
    return result?.messages.map((message) => message.ruleId ?? message.message);
  };

  beforeAll(async () => {
    await ignored("await Promise.resolve();");
  });

  test.each([
    "await account.recordPeriodStart();",
    "account.recordPeriodStart();",
    "void account.recordPeriodStart();",
    "void (await account.recordPeriodStart());",
    "await maybe?.recordPeriodStart();",
    "ready && (await account.recordPeriodStart());",
    "ready ? await account.recordPeriodStart() : undefined;",
    "await account.recordPeriodStart().catch(() => undefined);",
    "const { recordPeriodStart: save } = account; await save();",
    "const press = () => void account.recordPeriodStart(); press();",
    'await account.recordPeriodStart().then(() => "saved");',
    'return account.recordPeriodStart().then(() => "saved");',
    "void maybe?.recordPeriodStart().then(() => undefined);",
    "const saved = () => undefined; await account.recordPeriodStart().then(saved);",
  ])("%s is rejected", async (body) => {
    expect(await ignored(body)).toEqual(["bloom/no-ignored-result"]);
  });

  test.each([
    "return account.recordPeriodStart();",
    "return await account.recordPeriodStart();",
    "const result = await account.recordPeriodStart(); show(result);",
    "let result; result = await account.recordPeriodStart(); show(result);",
    "show(await account.recordPeriodStart());",
    "await account.recordPeriodStart().then(show);",
    "await account.recordPeriodStart().then((result) => { show(result); });",
    "return account.recordPeriodStart().then(undefined, () => undefined);",
    'await account.readPeriods().then(() => "read");',
    'switch ((await account.recordPeriodStart()).kind) { case "committed": return "saved"; }',
    "await account.readPeriods();",
    "await Promise.resolve();",
  ])("%s is allowed", async (body) => {
    expect(await ignored(body)).toEqual([]);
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
  const componentTest = "apps/web/src/today/today-screen.test.tsx";
  const componentTestSupport = "apps/web/src/test-support/today-screen.tsx";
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
    [
      componentTest,
      'import { waitFor } from "@testing-library/react";\nawait waitFor(() => ready());',
    ],
    [
      componentTest,
      'import { waitFor as settle } from "@testing-library/dom";\nawait settle(() => ready());',
    ],
    [
      componentTest,
      'import { waitForElementToBeRemoved } from "@testing-library/react";\nawait waitForElementToBeRemoved(dialog);',
    ],
    [
      componentTest,
      'import * as rtl from "@testing-library/react";\nawait rtl.waitFor(() => ready());',
    ],
    [componentTestSupport, "export const later = setTimeout(() => 1, 5);"],
  ]);
  expectAllowed([
    [
      componentTest,
      'import { screen } from "@testing-library/react";\nconst heading = await screen.findByRole("heading");',
    ],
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

describe("apps/web markup follows the static accessibility rules", () => {
  const component = "apps/web/src/today/today-screen.tsx";
  expectBlocked("jsx-a11y/alt-text", [
    [component, 'export const Bloom = () => <img src="/bloom.svg" />;'],
  ]);
  expectBlocked("jsx-a11y/click-events-have-key-events", [
    [
      component,
      "export const Day = ({ pick }: { pick: () => void }) => <div onClick={pick}>1</div>;",
    ],
  ]);
  expectAllowed([
    [
      component,
      "export const Day = ({ pick }: { pick: () => void }) => <button onClick={pick}>1</button>;",
    ],
  ]);
});

describe("apps/web sheets are built on the shared Drawer", () => {
  const native = "export const Sheet = () => <dialog open>Day</dialog>;";
  test.each([
    "apps/web/src/today/today-screen.tsx",
    "apps/web/src/ui/sheet.tsx",
    "apps/web/src/today/today-screen.test.tsx",
  ])("%s rejects a native dialog and names the Drawer", async (path) => {
    const [result] = await eslint.lintText(native, {
      filePath: join(root, path),
    });
    expect(result?.messages).toMatchObject([
      {
        ruleId: "no-restricted-syntax",
        message: expect.stringContaining("#ui/drawer") as unknown,
      },
    ]);
  });
  expectAllowed([
    [
      "apps/web/src/today/today-screen.tsx",
      'import { Drawer } from "#ui/drawer";\nexport const Sheet = () => <Drawer open>Day</Drawer>;',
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
