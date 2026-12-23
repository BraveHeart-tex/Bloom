import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { editIssue } from "./issue-edit.ts";
import { github, type Saved, url } from "./test-support/fake-github.ts";

const parentBody = `**Area:** Foundation and delivery · **Executor:** coding agents per slice
**Traceability:** reverses ADR 0008

## Acceptance criteria
- [ ] All sub-issues are closed.
`;

let folder = "";
const file = (name: string, text: string) => {
  const path = join(folder, name);
  writeFileSync(path, text);
  return path;
};
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), "bloom-issue-edit-"));
});

const issue = (overrides: Partial<Saved> = {}): Saved => ({
  title: "Old title",
  body: "Old body",
  labels: ["enhancement", "needs-triage"],
  parent: null,
  blockedBy: [],
  ...overrides,
});

test("rewrites a parent body, reparents it and swaps its triage label, reading each back", () => {
  const fake = github({ issues: { 91: issue({ parent: 5 }) }, existing: [2] });

  const outcome = editIssue(
    [
      "91",
      ...["--body-file", file("parent.md", parentBody), "--parent-ticket"],
      ...["--parent", "2", "--state", "ready-for-agent"],
    ],
    fake.runner,
  );

  expect(outcome.stderr).toBeUndefined();
  expect(JSON.parse(outcome.stdout ?? "")).toEqual({
    number: 91,
    url: url(91),
    title: "Old title",
    parent: 2,
    state: "ready-for-agent",
    status: "To Do",
  });
  const saved = fake.issues.get(91);
  expect(saved?.body).toBe(parentBody);
  expect(saved?.parent).toBe(2);
  expect(saved?.labels).toEqual(["enhancement", "ready-for-agent"]);
  expect(
    fake.calls.some(({ line }) => line.includes("-F replace_parent=true")),
  ).toBe(true);
});

test("accepts a read-back that differs only by the trailing newline GitHub drops", () => {
  const fake = github({ issues: { 91: issue() } });
  const body = file("trailing.md", `${parentBody}\n\n`);

  expect(
    editIssue(["91", "--body-file", body, "--parent-ticket"], fake.runner)
      .status,
  ).toBe(0);
});

test("writes nothing when the body fails lint", () => {
  const fake = github({ issues: { 91: issue() } });
  const body = file("placeholder.md", parentBody.replace("ADR", "#A"));

  const outcome = editIssue(
    ["91", "--body-file", body, "--parent-ticket"],
    fake.runner,
  );

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(
    'The body has the unfilled placeholder "#A"',
  );
  expect(fake.writes()).toEqual([]);
});

test("posts the comment after the edit and returns its URL, and a rerun does not repeat it", () => {
  const fake = github({ issues: { 91: issue() } });
  const args = [
    "91",
    ...["--body-file", file("b.md", parentBody), "--parent-ticket"],
    ...["--comment-file", file("comment.md", "Scope change: why.\n")],
  ];

  const first = editIssue(args, fake.runner);
  const rerun = editIssue(args, fake.runner);

  const comment = `${url(91)}#issuecomment-1`;
  expect(JSON.parse(first.stdout ?? "")).toMatchObject({ comment });
  expect(JSON.parse(rerun.stdout ?? "")).toMatchObject({ comment });
  expect(fake.issues.get(91)?.comments).toEqual([
    { url: comment, body: "Scope change: why." },
  ]);
  expect(fake.writes().map(({ args: [, command] }) => command)).toEqual([
    "edit",
    "comment",
    "edit",
  ]);
});

test("posts no comment when the edit fails", () => {
  const fake = github({ issues: { 91: issue() }, fail: "gh issue edit" });

  const outcome = editIssue(
    ["91", "--title", "T", "--comment-file", file("c.md", "Why.")],
    fake.runner,
  );

  expect(outcome.status).toBe(1);
  expect(fake.issues.get(91)?.comments).toBeUndefined();
});

test("refuses an empty comment before writing", () => {
  const fake = github({ issues: { 91: issue() } });

  const outcome = editIssue(
    ["91", "--title", "T", "--comment-file", file("empty.md", "\n")],
    fake.runner,
  );

  expect(outcome).toEqual({ status: 1, stderr: "--comment-file is empty." });
  expect(fake.writes()).toEqual([]);
});

test("reports a read-back mismatch", () => {
  const fake = github({ issues: { 91: issue() } });
  const original = fake.runner.text.bind(fake.runner);
  fake.runner.text = (command, args, input) =>
    args[0] === "issue" && args[1] === "edit"
      ? ""
      : original(command, args, input);

  const outcome = editIssue(
    ["91", "--body-file", file("p.md", parentBody), "--parent-ticket"],
    fake.runner,
  );

  expect(outcome).toEqual({
    status: 1,
    stderr: "Read-back mismatch: #91 has a different body.",
  });
});

test.each([
  [["91"]],
  [["x", "--title", "T"]],
  [["91", "--state", "ready"]],
  [["91", "--parent-ticket", "--title", "T"]],
])("refuses %j without calling GitHub", (args) => {
  const fake = github();

  expect(editIssue(args, fake.runner).status).toBe(1);
  expect(fake.calls).toEqual([]);
});
