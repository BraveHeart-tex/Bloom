import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, expect, test } from "vitest";
import { typesCheck } from "./types-check.ts";

const wrangler = fileURLToPath(
  new URL("../apps/api/node_modules/.bin/wrangler", import.meta.url),
);
const config = (bindings: string) => `{
  "name": "seeded",
  "main": "src/index.ts",
  "compatibility_date": "2026-12-16",
  ${bindings}
}
`;
const d1 = `"d1_databases": [{ "binding": "DB", "database_name": "seeded", "database_id": "00000000-0000-0000-0000-000000000000" }]`;
let worker = "";
let generated = "";

beforeAll(() => {
  worker = mkdtempSync(join(tmpdir(), "bloom-types-check-"));
  mkdirSync(join(worker, "src"));
  writeFileSync(join(worker, "src/index.ts"), "export default {};\n");
  writeFileSync(join(worker, "wrangler.jsonc"), config(d1));
  execFileSync(wrangler, ["types", "--include-runtime=false"], {
    cwd: worker,
    stdio: "ignore",
    env: { ...process.env, WRANGLER_HIDE_BANNER: "true" },
  });
  generated = readFileSync(join(worker, "worker-configuration.d.ts"), "utf8");
});

afterAll(() => {
  rmSync(worker, { recursive: true });
});

const alreadyGenerated = (dir: string, file: string) => {
  writeFileSync(join(dir, file), generated);
};

function check(
  committed: string | undefined,
  {
    bindings = d1,
    ...options
  }: { bindings?: string; generate?: typeof alreadyGenerated } = {},
) {
  writeFileSync(join(worker, "wrangler.jsonc"), config(bindings));
  rmSync(join(worker, "worker-configuration.d.ts"), { force: true });
  if (committed !== undefined) {
    writeFileSync(join(worker, "worker-configuration.d.ts"), committed);
  }
  const outcome = typesCheck({ worker, ...options });
  expect(readdirSync(worker).sort()).toEqual(
    committed === undefined
      ? ["src", "wrangler.jsonc"]
      : ["src", "worker-configuration.d.ts", "wrangler.jsonc"],
  );
  return outcome;
}

test("passes a file that matches a fresh wrangler types generation (spawns wrangler)", () => {
  const outcome = check(generated);

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toMatch(
    /worker-configuration\.d\.ts matches `wrangler types --include-runtime=false`\.$/,
  );
});

test("fails when wrangler.jsonc gains a binding the file lacks (spawns wrangler)", () => {
  const outcome = check(generated, {
    bindings: `${d1}, "vars": { "SEEDED": "one" }`,
  });

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(
    /worker-configuration\.d\.ts differs from `wrangler types --include-runtime=false` at line 2:/,
  );
});

test("fails on a hand edit that keeps the generated header", () => {
  const outcome = check(generated.replace("DB: D1Database;", "DB: string;"), {
    generate: alreadyGenerated,
  });

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("  committed: \tDB: string;");
  expect(outcome.stderr).toContain("  generated: \tDB: D1Database;");
});

test("fails when the file is missing", () => {
  const outcome = check(undefined, { generate: alreadyGenerated });

  expect(outcome).toEqual({
    status: 1,
    stderr: expect.stringMatching(
      /worker-configuration\.d\.ts is missing\. Generate it with `pnpm types` and commit it\.$/,
    ) as string,
  });
});
