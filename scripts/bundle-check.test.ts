import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";
import { bundleCheck } from "./bundle-check.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const workers: string[] = [];

afterEach(() => {
  for (const dir of workers.splice(0)) rmSync(dir, { recursive: true });
});

/** A synthetic Worker folder, holding the given files, outside the repository. */
function worker(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "bloom-bundle-check-"));
  workers.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

/** A Worker whose bundle metadata says these repository files put these many bytes in it. */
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

/** Builds a Worker folder the way `pnpm build` builds the API Worker. */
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
