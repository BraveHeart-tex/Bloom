import { execFileSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test, type TestContext } from "vitest";
import { lintChanged } from "./lint-changed.ts";

const DEBUGGER = "debugger;\n";
const config = `export default [
  { ignores: ["eslint-ignored.ts"] },
  { files: ["**/*.{js,cjs,mjs,ts,tsx,jsx}"], rules: { "no-debugger": "warn" } },
];
`;

function repository(t: TestContext) {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "bloom-lint-changed-")));
  t.onTestFinished(() => {
    rmSync(cwd, { recursive: true, force: true });
  });
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const write = (file: string, content: string) => {
    const path = join(cwd, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  };
  const commit = () => {
    git("add", "-A");
    git(
      "-c",
      "core.hooksPath=/dev/null",
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.com",
      "commit",
      "-qm",
      "Fixture",
    );
    return git("rev-parse", "HEAD");
  };

  git("init", "-q");
  git("config", "core.filemode", "true");
  write(".gitignore", "/git-ignored.ts\n");
  write("eslint.config.js", config);

  const lint = (args: string[]) => {
    const outcome = lintChanged(args, { cwd, stdio: "pipe" });
    const reported = [...(outcome.stdout ?? "").matchAll(/^\S.*$/gm)]
      .map(([line]) => line)
      .filter((line) => !/^✖|problems?\b/.test(line))
      .map((line) => line.slice(cwd.length + 1))
      .sort();
    return { ...outcome, reported };
  };

  return {
    cwd,
    git,
    write,
    commit,
    lint,
    remove: (file: string) => {
      rmSync(join(cwd, file));
    },
  };
}

test("lints exactly the changed and untracked JS/TS files (spawns git and ESLint)", (t) => {
  const { cwd, git, write, commit, lint, remove } = repository(t);
  for (const file of [
    "modified.ts",
    "deleted.ts",
    "renamed.ts",
    "mode.ts",
    "unchanged.ts",
    "staged-removal-recreated.ts",
    "staged-removal-restored.ts",
  ])
    write(file, DEBUGGER);
  write("committed.js", "");
  const base = commit();

  write("notes.md", DEBUGGER);
  const clean = lint([base]);
  expect(clean.status, clean.stderr).toBe(0);
  expect(clean.reported).toEqual([]);

  write("committed.js", DEBUGGER);
  commit();
  write("modified.ts", `${DEBUGGER}// edited\n`);
  write("added.ts", DEBUGGER);
  write("a folder/untracked.tsx", DEBUGGER);
  write("git-ignored.ts", DEBUGGER);
  write("eslint-ignored.ts", DEBUGGER);
  remove("deleted.ts");
  git("mv", "renamed.ts", "renamed-to.ts");
  chmodSync(join(cwd, "mode.ts"), 0o755);
  git("rm", "-q", "staged-removal-recreated.ts");
  write("staged-removal-recreated.ts", `${DEBUGGER}// edited\n`);
  git("rm", "-q", "staged-removal-restored.ts");
  write("staged-removal-restored.ts", DEBUGGER);

  const result = lint([base]);
  expect(result.status, result.stderr).toBe(1);
  expect(result.reported).toEqual(
    [
      "a folder/untracked.tsx",
      "added.ts",
      "committed.js",
      "mode.ts",
      "modified.ts",
      "renamed-to.ts",
      "staged-removal-recreated.ts",
    ].sort(),
  );
});

test("passes a clean change and fails on a seeded lint error (spawns git and ESLint)", (t) => {
  const { write, commit, lint } = repository(t);
  const base = commit();

  write("clean.ts", "export const value = 1;\n");
  expect(lint([base]).status).toBe(0);

  write("broken.ts", "const = 1;\n");
  const result = lint([base]);
  expect(result.status).toBe(1);
  expect(result.stdout).toContain("broken.ts");
  expect(result.stdout).toContain("Parsing error");
});

test("rejects a bad base and wrong arguments with actionable errors (spawns git)", (t) => {
  const { commit, lint } = repository(t);
  commit();

  const missing = lint(["no-such-base"]);
  expect(missing.status).toBe(1);
  expect(missing.stderr).toContain(`"no-such-base" is not a commit`);

  for (const args of [[], ["HEAD", "extra"]]) {
    const usage = lint(args);
    expect(usage.status).toBe(1);
    expect(usage.stderr).toMatch(/^Usage: pnpm lint:changed <base>/);
  }
});

test("fails on a changed file Prettier would reformat, Markdown and YAML included (spawns git, Prettier and ESLint)", (t) => {
  const { write, commit, lint } = repository(t);
  write("unchanged.md", "#  Left alone\n");
  const base = commit();

  write("clean.ts", "export const value = 1;\n");
  write("clean.md", "# Title\n");
  write("data.bin", "not a format Prettier knows\n");
  const clean = lint([base]);
  expect(clean.status, clean.stderr).toBe(0);

  write("messy.md", "#  Title\n");
  write("messy.yml", "key:   value\n");
  write("messy.ts", "export const value=1\n");
  const result = lint([base]);
  expect(result.status).toBe(1);
  const report = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  for (const file of ["messy.md", "messy.yml", "messy.ts"])
    expect(report).toContain(file);
  for (const file of ["unchanged.md", "clean.md", "clean.ts", "data.bin"])
    expect(report).not.toContain(file);
});
