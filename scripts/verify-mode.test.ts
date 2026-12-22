import { expect, test } from "vitest";
import { classifyDiff, runVerifyMode, selectMode } from "./verify-mode.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const zero = "0".repeat(40);
const blob = "b".repeat(40);
const entry = (header: string, ...paths: string[]) =>
  [header, ...paths].map((token) => `${token}\0`).join("");
const add = (path: string, mode = "100644") =>
  entry(`:000000 ${mode} ${zero} ${blob} A`, path);
const edit = (path: string, from = "100644", to = "100644") =>
  entry(`:${from} ${to} ${blob} ${blob} M`, path);

test.each([
  "docs/agents/verification.md",
  "docs/adr/0010-pr-only-integration-through-a-merge-queue.md",
  "docs/new.md",
  ".agents/skills/implement-issue/SKILL.md",
  "README.md",
  "GLOSSARY.md",
  "AGENTS.md",
])("selects markdown for an add or edit of %s", (path) => {
  expect(classifyDiff(add(path)).mode).toBe("markdown");
  expect(classifyDiff(edit(path)).mode).toBe("markdown");
});

test("selects markdown when every entry is allowlisted", () => {
  expect(
    classifyDiff(add("docs/a.md") + edit("README.md") + edit("AGENTS.md")),
  ).toEqual({ mode: "markdown", reason: "3 allowlisted Markdown file(s)" });
});

test.each([
  ["docs/dependencies.md", "read by scripts/dependency-policy.test.ts"],
  ["docs/notes.txt", "not Markdown"],
  ["docs/README.MD", "not lowercase .md"],
  ["apps/web/README.md", "outside docs/"],
  [".agents/skills/design-ticket/templates/frames.md", "a skill template"],
  [".agents/skills/SKILL.md", "no skill folder"],
  [".claude/skills/implement-issue/SKILL.md", "not .agents"],
  ["CLAUDE.md", "not an allowlisted root file"],
  ["package.json", "code"],
  ["scripts/verify-mode.ts", "code"],
])("selects full for an edit of %s (%s)", (path) => {
  expect(classifyDiff(edit(path))).toEqual({
    mode: "full",
    reason: `${path} is outside the Markdown allowlist`,
  });
});

test("selects full when one entry of many is outside the allowlist", () => {
  expect(
    classifyDiff(edit("README.md") + edit("package.json") + add("docs/a.md"))
      .mode,
  ).toBe("full");
});

test.each([
  [
    "a delete",
    entry(`:100644 000000 ${blob} ${zero} D`, "docs/a.md"),
    "D docs/a.md",
  ],
  [
    "a rename",
    entry(`:100644 100644 ${blob} ${blob} R100`, "docs/a.md", "docs/b.md"),
    "R docs/a.md",
  ],
  [
    "a copy",
    entry(`:100644 100644 ${blob} ${blob} C90`, "docs/a.md", "docs/b.md"),
    "C docs/a.md",
  ],
  [
    "a type change",
    entry(`:100644 120000 ${blob} ${blob} T`, "docs/a.md"),
    "T docs/a.md",
  ],
  [
    "a mode change to executable",
    edit("docs/a.md", "100644", "100755"),
    "docs/a.md is not a regular, non-executable file",
  ],
  [
    "an edit of an executable file",
    edit("docs/a.md", "100755", "100755"),
    "M docs/a.md",
  ],
  [
    "an executable add",
    add("docs/a.md", "100755"),
    "docs/a.md is not a regular, non-executable file",
  ],
  [
    "a symlink add",
    add("docs/a.md", "120000"),
    "docs/a.md is not a regular, non-executable file",
  ],
  ["an empty diff", "", "empty diff"],
  ["a truncated diff", add("docs/a.md").slice(0, -1), "truncated diff"],
  [
    "an entry with no path",
    `:000000 100644 ${zero} ${blob} A\0`,
    "unreadable diff",
  ],
  [
    "an unreadable header",
    entry("garbage", "docs/a.md"),
    'unreadable diff entry "garbage"',
  ],
])("selects full for %s", (_name, raw, reason) => {
  expect(classifyDiff(raw)).toEqual({ mode: "full", reason });
});

const base = "1".repeat(40);
const head = "2".repeat(40);
const mergeBase = "3".repeat(40);

function git(diff: string | Error, merge: string | Error = `${mergeBase}\n`) {
  return fakeRunner([
    ["git merge-base", merge],
    ["git diff", diff],
  ]);
}

test("diffs the pull request from its merge base to its head", () => {
  const { runner, calls } = git(edit("README.md"));

  expect(selectMode({ event: "pull_request", base, head }, runner).mode).toBe(
    "markdown",
  );
  expect(calls.map((call) => call.args)).toEqual([
    ["merge-base", base, head],
    ["diff", "--raw", "-z", "-M", "--no-abbrev", mergeBase, head],
  ]);
});

test.each(["push", "workflow_dispatch", "merge_group", "schedule", undefined])(
  "selects full for every %s run without reading git",
  (event) => {
    const { runner, calls } = git(edit("README.md"));

    expect(selectMode({ event, base, head }, runner)).toEqual({
      mode: "full",
      reason: `${event ?? "an unnamed event"} runs verify in full`,
    });
    expect(calls).toEqual([]);
  },
);

test.each([
  ["no base", { base: undefined }],
  ["no head", { head: "" }],
  ["a short head", { head: "abc123" }],
])("selects full for a pull request with %s", (_name, overrides) => {
  const { runner } = git(edit("README.md"));

  expect(
    selectMode({ event: "pull_request", base, head, ...overrides }, runner),
  ).toEqual({ mode: "full", reason: "pull request base or head unavailable" });
});

test.each([
  ["merge-base fails", git(edit("README.md"), new Error("fatal: bad object"))],
  ["diff fails", git(new Error("fatal: bad revision\nmore"))],
])("selects full when git %s", (_name, { runner }) => {
  const selected = selectMode({ event: "pull_request", base, head }, runner);

  expect(selected.mode).toBe("full");
  expect(selected.reason).toMatch(/^git failed: fatal: bad/);
  expect(selected.reason).not.toContain("more");
});

test("selects full when the merge base is unreadable", () => {
  const { runner } = git(edit("README.md"), "\n");

  expect(selectMode({ event: "pull_request", base, head }, runner)).toEqual({
    mode: "full",
    reason: "merge base unavailable",
  });
});

test("prints the mode and writes it to the step output", () => {
  const { runner } = git(edit("README.md"));
  const outputs: string[] = [];

  const outcome = runVerifyMode(
    {
      GITHUB_EVENT_NAME: "pull_request",
      BASE_SHA: base,
      HEAD_SHA: head,
      GITHUB_OUTPUT: "/out",
    },
    { runner, append: (path, line) => outputs.push(`${path}:${line}`) },
  );

  expect(outcome).toEqual({
    status: 0,
    stdout: "Verify mode: markdown (1 allowlisted Markdown file(s))",
  });
  expect(outputs).toEqual(["/out:mode=markdown\n"]);
});

test("still prints the mode when no step output is set", () => {
  const { runner } = git(edit("README.md"));
  const outputs: string[] = [];

  const outcome = runVerifyMode(
    { GITHUB_EVENT_NAME: "push" },
    { runner, append: (path, line) => outputs.push(`${path}:${line}`) },
  );

  expect(outcome.stdout).toBe("Verify mode: full (push runs verify in full)");
  expect(outputs).toEqual([]);
});
