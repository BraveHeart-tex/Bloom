import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { outboundCheck } from "./outbound-check.ts";

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true });
});

interface Destination {
  reference: string;
  purpose: string;
  ticket: string;
  resolves?: string[];
}

const runtime = (
  name: string,
  files: string[],
  destinations: Destination[] = [],
  except: string[] = [],
) => ({
  runtime: name,
  files,
  except,
  destinations,
  notScanned: [] as string[],
});

const listed = (reference: string): Destination => ({
  reference,
  purpose: "Seeded purpose",
  ticket: "#1",
});

function config(
  overrides: Partial<Record<string, ReturnType<typeof runtime>>> = {},
) {
  return {
    exclude: ["**/*.test.ts"],
    runtimes: [
      overrides.browser ??
        runtime(
          "browser",
          ["apps/web/src/**", "packages/*/src/**"],
          [],
          ["apps/web/src/service-worker/**"],
        ),
      overrides.sw ??
        runtime("service worker", [
          "apps/web/src/service-worker/**",
          "packages/*/src/**",
        ]),
      overrides.worker ??
        runtime("Worker", ["apps/api/src/**", "packages/*/src/**"]),
      overrides.ci ?? runtime("CI", ["scripts/**"]),
    ],
  };
}

function repo(files: Record<string, string>, allowlist: object = config()) {
  const root = mkdtempSync(join(tmpdir(), "bloom-outbound-check-"));
  roots.push(root);
  const all = { "outbound.json": JSON.stringify(allowlist), ...files };
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const clean = {
  "apps/web/src/main.tsx": 'fetch("/api/session");',
  "apps/api/src/index.ts": "export default {};",
  "packages/domain/src/index.ts": "export const x = 1;",
  "scripts/deploy.sh": 'curl "https://$domain/"\n',
};

function failure(root: string) {
  const outcome = outboundCheck({ root });
  expect(outcome.status).toBe(1);
  return outcome.stderr?.split("\n").slice(1, -1) ?? [];
}

test("passes when every runtime's references are in its allowlist, counting them", () => {
  const root = repo(
    clean,
    config({ ci: runtime("CI", ["scripts/**"], [listed("https://$domain")]) }),
  );

  expect(outboundCheck({ root })).toEqual({
    status: 0,
    stdout:
      "Every outbound reference is in its runtime's allowlist (outbound.json): browser 0, service worker 0, Worker 0, CI 1.",
  });
});

test("fails on a Worker destination outside the Worker allowlist, naming file, line and reference", () => {
  const root = repo({
    ...clean,
    "apps/api/src/index.ts":
      'export default {\n  fetch() {\n    return fetch("https://api.example.com/v1?q=1");\n  },\n};',
  });

  expect(failure(root)).toEqual([
    "  Worker: apps/api/src/index.ts:3 https://api.example.com",
    "  CI: scripts/deploy.sh:1 https://$domain",
  ]);
});

test("keeps the port in a destination and finds ws, http and quoted protocol-relative references", () => {
  const root = repo({
    "apps/web/src/main.tsx": [
      'new WebSocket("wss://push.example.com:8443/feed");',
      "const a = `http://${host}/x`;",
      "const b = '//cdn.example.com/a.png';",
    ].join("\n"),
  });

  expect(failure(root)).toEqual([
    "  browser: apps/web/src/main.tsx:1 wss://push.example.com:8443",
    "  browser: apps/web/src/main.tsx:2 http://${host}",
    "  browser: apps/web/src/main.tsx:3 //cdn.example.com",
  ]);
});

test("a shared package's destination must be in every runtime that imports packages", () => {
  const root = repo(
    {
      "packages/contracts/src/index.ts":
        'export const api = "https://api.example.com";',
    },
    config({
      browser: runtime(
        "browser",
        ["packages/*/src/**"],
        [listed("https://api.example.com")],
      ),
    }),
  );

  expect(failure(root)).toEqual([
    "  service worker: packages/contracts/src/index.ts:1 https://api.example.com",
    "  Worker: packages/contracts/src/index.ts:1 https://api.example.com",
  ]);
});

test("service worker code is checked against the service worker allowlist, not the browser's", () => {
  const root = repo(
    {
      "apps/web/src/service-worker/sw.ts":
        'fetch("https://fcm.example.com/send");',
    },
    config({
      browser: runtime(
        "browser",
        ["apps/web/src/**"],
        [listed("https://fcm.example.com")],
        ["apps/web/src/service-worker/**"],
      ),
    }),
  );

  expect(failure(root)).toEqual([
    "  browser: https://fcm.example.com is listed but no browser file references it",
    "  service worker: apps/web/src/service-worker/sw.ts:1 https://fcm.example.com",
  ]);
});

test("fails on a listed destination no file of that runtime references", () => {
  const root = repo(
    {},
    config({ ci: runtime("CI", ["scripts/**"], [listed("https://gone.dev")]) }),
  );

  expect(failure(root)).toEqual([
    "  CI: https://gone.dev is listed but no CI file references it",
  ]);
});

test("fails on app or package source that belongs to no runtime", () => {
  const root = repo({ "apps/admin/src/index.ts": "export {};" });

  expect(failure(root)).toEqual([
    "  apps/admin/src/index.ts belongs to no runtime",
  ]);
});

test("ignores excluded files and a bare scheme with no host", () => {
  const root = repo({
    "apps/api/src/index.test.ts": 'fetch("https://api.example.com");',
    "scripts/issue.ts": 'url.startsWith("https://");',
  });

  expect(outboundCheck({ root }).status).toBe(0);
});

test("the real exclusions skip a component test but scan the component beside it", () => {
  const { exclude } = JSON.parse(
    readFileSync(join(import.meta.dirname, "../outbound.json"), "utf8"),
  ) as { exclude: string[] };
  const probe = 'export const url = "https://probe.example.com";';
  const root = repo(
    {
      "apps/web/src/probe.test.tsx": probe,
      "apps/web/src/probe.tsx": probe,
    },
    { ...config(), exclude },
  );

  expect(failure(root)).toEqual([
    "  browser: apps/web/src/probe.tsx:1 https://probe.example.com",
  ]);
});

test("the real browser globs scan the lab's code but not the links in its handoff file", () => {
  const { runtimes } = JSON.parse(
    readFileSync(join(import.meta.dirname, "../outbound.json"), "utf8"),
  ) as ReturnType<typeof config>;
  const browser = runtimes.find((entry) => entry.runtime === "browser");
  const probe = "https://probe.example.com";
  const root = repo(
    {
      "apps/web/lab/1/handoff.json": `{ "url": "${probe}/commit/1" }`,
      "apps/web/lab/1/A-Probe.tsx": `export const url = "${probe}";`,
      "apps/web/lab/index.html": `<a href="${probe}">Probe</a>`,
      "apps/web/lab/lab.css": `@import "${probe}/lab.css";`,
    },
    config({ browser }),
  );

  expect(failure(root)).toEqual([
    `  browser: apps/web/lab/1/A-Probe.tsx:1 ${probe}`,
    `  browser: apps/web/lab/index.html:1 ${probe}`,
    `  browser: apps/web/lab/lab.css:1 ${probe}`,
  ]);
});

test("refuses an allowlist without exactly the four runtimes", () => {
  const allowlist = config();
  allowlist.runtimes.pop();

  expect(outboundCheck({ root: repo({}, allowlist) })).toEqual({
    status: 1,
    stderr:
      "outbound.json must list the runtimes browser, service worker, Worker, CI in that order.",
  });
});

test("prints the inventory as Markdown, one table per runtime", () => {
  const root = repo(
    clean,
    config({
      ci: {
        ...runtime(
          "CI",
          ["scripts/**"],
          [
            {
              ...listed("https://$domain"),
              resolves: ["https://a.dev", "https://b.dev"],
            },
          ],
        ),
        notScanned: ["Tool traffic."],
      },
    }),
  );

  expect(outboundCheck({ root, inventory: true }).stdout).toBe(
    [
      "### browser",
      "",
      "No destinations.",
      "",
      "### service worker",
      "",
      "No destinations.",
      "",
      "### Worker",
      "",
      "No destinations.",
      "",
      "### CI",
      "",
      "| Reference | Resolves to | Purpose | Ticket |",
      "| --- | --- | --- | --- |",
      "| `https://$domain` | `https://a.dev`, `https://b.dev` | Seeded purpose | #1 |",
      "",
      "Not scanned:",
      "",
      "- Tool traffic.",
    ].join("\n"),
  );
});
