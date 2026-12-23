import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, expect, test } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dirs: string[] = [];

afterAll(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true });
});

const run = (command: string, args: string[]) =>
  promisify(execFile)(command, args, { cwd: root });

async function artifactHash() {
  const { stdout } = await run("bash", ["scripts/artifact-hash.sh"]);
  return stdout.trim();
}

async function webBuild() {
  const dir = mkdtempSync(join(tmpdir(), "bloom-web-build-"));
  dirs.push(dir);
  await run("pnpm", [
    ...["--filter", "@bloom/web", "build"],
    ...["--outDir", dir, "--emptyOutDir"],
  ]);
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
  return Object.fromEntries(
    files
      .sort()
      .map((file) => [
        file.slice(dir.length),
        createHash("sha256").update(readFileSync(file)).digest("hex"),
      ]),
  );
}

test.concurrent(
  "two real Worker builds of the same tree give the same artifact hash (runs wrangler twice; needs pnpm build first)",
  async () => {
    await run("pnpm", ["--filter", "@bloom/api", "build"]);
    const first = await artifactHash();
    await run("pnpm", ["--filter", "@bloom/api", "build"]);

    expect(await artifactHash()).toBe(first);
  },
);

test.concurrent(
  "two real static asset builds of the same tree are byte-identical (runs vite twice into temporary folders)",
  async () => {
    const first = await webBuild();

    expect(Object.keys(first)).toContain("/index.html");
    expect(await webBuild()).toEqual(first);
  },
);
