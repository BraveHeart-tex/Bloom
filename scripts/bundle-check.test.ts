import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";
import { bundleCheck, webBundleCheck } from "./bundle-check.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const workers: string[] = [];

afterEach(() => {
  for (const dir of workers.splice(0)) rmSync(dir, { recursive: true });
});

function worker(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "bloom-bundle-check-"));
  workers.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

function bundled(inputs: Record<string, number>) {
  const dir = worker({});
  const meta = {
    inputs: {},
    outputs: {
      "dist/index.js": {
        bytes: 10,
        inputs: Object.fromEntries(
          Object.entries(inputs).map(([path, bytesInOutput]) => [
            join(root, path),
            { bytesInOutput },
          ]),
        ),
      },
    },
  };
  mkdirSync(join(dir, "dist"));
  writeFileSync(join(dir, "dist/bundle-meta.json"), JSON.stringify(meta));
  writeFileSync(join(dir, "dist/index.js"), "x".repeat(10));
  return dir;
}

function build(dir: string) {
  const wrangler = join(root, "apps/api/node_modules/wrangler/bin/wrangler.js");
  execFileSync(
    process.execPath,
    [wrangler, "deploy", "--dry-run", "--outdir", "dist", "--metafile"],
    { cwd: dir, stdio: "pipe", env: { ...process.env, WRANGLER_LOG: "error" } },
  );
}

test("fails a real Worker build that bundles domain code through a re-export, naming the module (runs wrangler)", () => {
  const dir = worker({
    "wrangler.json": JSON.stringify({
      name: "seeded",
      main: "src/index.ts",
      compatibility_date: "2026-12-16",
      send_metrics: false,
    }),
    "src/dates.ts": `export { parseCalendarDate } from ${JSON.stringify(join(root, "packages/domain/src/index.ts"))};\n`,
    "src/index.ts": [
      'import { parseCalendarDate } from "./dates.ts";',
      "export default {",
      "  fetch(request: Request) {",
      "    return new Response(String(parseCalendarDate(new URL(request.url).search)));",
      "  },",
      "};",
      "",
    ].join("\n"),
  });
  build(dir);

  const outcome = bundleCheck({ worker: dir });

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(
    /^The Worker bundle contains health-domain code:\n {2}packages\/domain\/src\/calendar-date\.ts \(\d+ bytes\)$/m,
  );
});

test.each([
  "apps/web/src/local/commands.ts",
  "apps/web/src/backup/envelope.ts",
])("names bundled %s", (path) => {
  const outcome = bundleCheck({
    worker: bundled({ "apps/api/src/index.ts": 100, [path]: 40 }),
  });

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(`  ${path} (40 bytes)`);
});

test("passes when domain modules were imported but contribute no bytes", () => {
  const outcome = bundleCheck({
    worker: bundled({
      "apps/api/src/index.ts": 100,
      "packages/domain/src/index.ts": 0,
      "packages/contracts/src/index.ts": 20,
    }),
  });

  expect(outcome).toEqual({
    status: 0,
    stdout: "The Worker bundle contains no health-domain code (2 modules).",
  });
});

test("fails when the built bundle no longer matches its metadata", () => {
  const dir = bundled({ "apps/api/src/index.ts": 10 });
  writeFileSync(join(dir, "dist/index.js"), "rebuilt without metadata");

  const outcome = bundleCheck({ worker: dir });

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(/metadata is stale.*--metafile/);
});

test("fails without bundle metadata, saying how to produce it", () => {
  const outcome = bundleCheck({ worker: worker({}) });

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(/bundle-meta\.json.*--metafile/s);
});

const testPolicies = join(
  root,
  "packages/domain/src/test-support/prediction-policies.ts",
);

test("names the output file of a real minified web build that holds a test policy (runs vite)", () => {
  const useTestPolicies = [
    `import { availablePolicies } from ${JSON.stringify(testPolicies)};`,
    'Reflect.set(globalThis, "seeded", availablePolicies);',
    "",
  ].join("\n");
  const dir = worker({
    "app.js": useTestPolicies,
    "service-worker.js": useTestPolicies,
    "vite.config.js": `export default ${JSON.stringify({
      logLevel: "error",
      build: {
        rollupOptions: {
          input: {
            "assets/app": "app.js",
            "service-worker": "service-worker.js",
          },
          output: {
            entryFileNames: "[name].js",
            chunkFileNames: "assets/[name].js",
          },
        },
      },
    })};\n`,
  });
  execFileSync(
    process.execPath,
    [join(root, "apps/web/node_modules/vite/bin/vite.js"), "build"],
    { cwd: dir, stdio: "pipe" },
  );

  const outcome = webBundleCheck({ web: dir });

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(
    /^The web build contains a test prediction policy:\n {2}assets\//,
  );
});

test.each(["assets/index-a1.js", "service-worker.js"])(
  "names %s when it holds a test policy",
  (path) => {
    const outcome = webBundleCheck({
      web: worker({
        "dist/assets/index-a1.js": "app()",
        "dist/service-worker.js": "precache()",
        [`dist/${path}`]: 'const p={id:"test-policy-phase"}',
      }),
    });

    expect(outcome.status).toBe(1);
    expect(outcome.stderr?.split("\n").slice(1, -1)).toEqual([`  ${path}`]);
  },
);

test("passes a web build that holds only shipped policies", () => {
  const outcome = webBundleCheck({
    web: worker({
      "dist/assets/index-a1.js": 'const p={id:"phase-calendar"}',
      "dist/service-worker.js": "precache()",
    }),
  });

  expect(outcome).toEqual({
    status: 0,
    stdout:
      "The web app and service worker contain no test prediction policy (2 files).",
  });
});

test.each([
  { missing: "service worker", file: "dist/assets/index-a1.js" },
  { missing: "web app", file: "dist/service-worker.js" },
])("fails without a built $missing", ({ file }) => {
  const outcome = webBundleCheck({ web: worker({ [file]: "built()" }) });

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(/pnpm build/);
});
