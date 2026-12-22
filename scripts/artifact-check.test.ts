import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { artifactCheck } from "./artifact-check.ts";

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true });
});

function artifact(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "bloom-artifact-check-"));
  dirs.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

const shell = [
  "<!doctype html>",
  '<html lang="en">',
  "  <head>",
  '    <script type="module" crossorigin src="/assets/index-abc.js"></script>',
  '    <link rel="modulepreload" href="/assets/vendor-abc.js" />',
  '    <link rel="stylesheet" href="https://fonts.example.com/style.css" />',
  "  </head>",
  '  <body><div id="root"></div></body>',
  "</html>",
].join("\n");

const clean = {
  "index.html": shell,
  "assets/index-abc.js":
    'import("./chunk-abc.js");fetch("/api/health");const e="https://react.dev/errors/"+n;',
  "assets/chunk-abc.js": 'new Worker(new URL("./worker.js",import.meta.url));',
  "index.js.map": JSON.stringify({
    sources: ["../src/index.ts", "../node_modules/react/index.js"],
    sourcesContent: ["// see https://cdn.example.com/lib.js\nexport {};", ""],
  }),
};

function failure(files: Record<string, string>) {
  const outcome = artifactCheck({ dirs: [artifact(files)] });
  expect(outcome.status).toBe(1);
  return outcome.stderr?.split("\n") ?? [];
}

test("passes an artifact with only same-origin scripts, naming how many files it read", () => {
  const outcome = artifactCheck({ dirs: [artifact(clean)] });

  expect(outcome).toEqual({
    status: 0,
    stdout:
      "The built artifact has no remote scripts, prohibited SDKs or secret-looking values (4 files).",
  });
});

test.each([
  [
    "an HTML script src",
    "index.html",
    '<script src="https://cdn.example.com/widget.js"></script>',
    "https://cdn.example.com/widget.js",
  ],
  [
    "a protocol-relative HTML script src",
    "index.html",
    "<script async src=//cdn.example.com/w.js></script>",
    "//cdn.example.com/w.js",
  ],
  [
    "a remote modulepreload",
    "index.html",
    '<link href="https://cdn.example.com/m.js" rel="modulepreload">',
    "https://cdn.example.com/m.js",
  ],
  [
    "a remote base URL that re-points relative scripts",
    "index.html",
    '<base href="https://cdn.example.com/">',
    "https://cdn.example.com/",
  ],
  [
    "a dynamic import",
    "assets/a.js",
    'await import("https://cdn.example.com/mod")',
    "https://cdn.example.com/mod",
  ],
  [
    "a static import",
    "assets/a.js",
    'import{x}from"https://cdn.example.com/mod";',
    "https://cdn.example.com/mod",
  ],
  [
    "importScripts in a service worker",
    "sw.js",
    "importScripts('https://cdn.example.com/sw-lib')",
    "https://cdn.example.com/sw-lib",
  ],
  [
    "a remote Worker",
    "assets/a.js",
    "new Worker(`https://cdn.example.com/w`)",
    "https://cdn.example.com/w",
  ],
  [
    "a remote service worker registration",
    "assets/a.js",
    'navigator.serviceWorker.register("https://cdn.example.com/sw")',
    "https://cdn.example.com/sw",
  ],
  [
    "an injected script URL",
    "assets/a.js",
    's.src="https://cdn.example.com/tag.min.js?v=1";',
    "https://cdn.example.com/tag.min.js?v=1",
  ],
])(
  "fails on a remote script in %s, naming the file and URL",
  (_, file, text, url) => {
    expect(failure({ ...clean, [file]: text })).toContain(
      `  ${file}: remote script ${url}`,
    );
  },
);

test.each([
  [
    "analytics",
    "assets/a.js",
    'fetch("https://www.google-analytics.com/g/collect")',
    "Google Analytics",
  ],
  [
    "a tag manager",
    "assets/a.js",
    'w.dataLayer=w.dataLayer||[];u="https://www.googletagmanager.com/gtm"',
    "Google Tag Manager",
  ],
  ["session replay", "assets/a.js", "window._hjSettings={hjid:1}", "Hotjar"],
  [
    "a diagnostic SDK",
    "index.js",
    'fetch("https://o1.ingest.sentry.io/api/1/envelope/")',
    "Sentry",
  ],
  ["a diagnostic SDK global", "index.js", "globalThis.__SENTRY__={}", "Sentry"],
  [
    "a bundled SDK package in a source map",
    "index.js.map",
    JSON.stringify({ sources: ["../node_modules/posthog-js/dist/module.js"] }),
    "PostHog",
  ],
])("fails on %s, naming the file and SDK", (_, file, text, sdk) => {
  expect(failure({ ...clean, [file]: text })).toContainEqual(
    expect.stringMatching(new RegExp(`^  ${file}: prohibited SDK ${sdk} \\(`)),
  );
});

test.each([
  ["a private key", "-----BEGIN RSA PRIVATE KEY-----", "private key"],
  ["an AWS access key", "AKIASEEDEDEXAMPLE000", "AWS access key"],
  ["a GitHub token", `ghp_${"a".repeat(36)}`, "GitHub token"],
  ["a Stripe secret key", `sk_live_${"a".repeat(24)}`, "Stripe secret key"],
  ["a Slack token", "xoxb-0000000000-seeded", "Slack token"],
  ["a service-account key", '"type": "service_account"', "service-account key"],
  [
    "a JSON Web Token",
    `eyJ${"a".repeat(12)}.eyJ${"b".repeat(12)}.${"c".repeat(12)}`,
    "JSON Web Token",
  ],
])(
  "fails on %s anywhere, source maps included, without printing the value",
  (_, value, kind) => {
    const lines = failure({
      ...clean,
      "index.js.map": JSON.stringify({ sources: [], sourcesContent: [value] }),
    });

    expect(lines).toContain(`  index.js.map: secret-looking value (${kind})`);
    expect(lines.join("\n")).not.toContain(value);
  },
);

test("names every finding across files and directories", () => {
  const web = artifact({
    "index.html": '<script src="https://cdn.example.com/a.js"></script>',
  });
  const api = artifact({ "index.js": "AKIASEEDEDEXAMPLE000" });

  const outcome = artifactCheck({ dirs: [web, api] });

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(
    "  index.html: remote script https://cdn.example.com/a.js",
  );
  expect(outcome.stderr).toContain(
    "  index.js: secret-looking value (AWS access key)",
  );
});

test("fails when a directory is missing or empty, so an unbuilt artifact never passes", () => {
  const missing = join(artifact({}), "dist");
  const empty = artifact({});

  const unbuilt = artifactCheck({ dirs: [missing] });
  const unfilled = artifactCheck({ dirs: [empty] });

  expect(unbuilt.status).toBe(1);
  expect(unbuilt.stderr).toContain(
    "is missing. Build the artifact first (pnpm build).",
  );
  expect(unfilled.status).toBe(1);
  expect(unfilled.stderr).toContain(
    "is empty. Build the artifact first (pnpm build).",
  );
});
