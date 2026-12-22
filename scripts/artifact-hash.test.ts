import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true });
});

function pnpm(args: string[]) {
  execFileSync("pnpm", args, { cwd: root, stdio: "ignore" });
}

function artifactHash() {
  return execFileSync("bash", ["scripts/artifact-hash.sh"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
}

function webBuild() {
  const dir = mkdtempSync(join(tmpdir(), "bloom-web-build-"));
  dirs.push(dir);
  pnpm(["--filter", "@bloom/web", "build", "--outDir", dir, "--emptyOutDir"]);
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

test("two real Worker builds of the same tree give the same artifact hash (runs wrangler twice; needs pnpm build first)", () => {
  pnpm(["--filter", "@bloom/api", "build"]);
  const first = artifactHash();
  pnpm(["--filter", "@bloom/api", "build"]);

  expect(artifactHash()).toBe(first);
}, 60_000);

test("two real static asset builds of the same tree are byte-identical (runs vite twice into temporary folders)", () => {
  const first = webBuild();

  expect(Object.keys(first)).toContain("/index.html");
  expect(webBuild()).toEqual(first);
}, 60_000);
