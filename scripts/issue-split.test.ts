import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { splitIssues } from "./issue-split.ts";
import { github, type Saved } from "./test-support/fake-github.ts";

const header = `**Area:** Foundation and delivery · **Executor:** coding agent
**Traceability:** slice of {{parent}}`;

const slice = (what: string) => `${header}

## What to build
${what}

## Read
- \`docs/agents/tickets.md\`

## Preserve
- \`pnpm verify\` stays the single entry point.

## Acceptance criteria
- [ ] It works.

## Escalate when
- A gate would weaken.
`;

const parentBody = `${header.replace(" slice of {{parent}}", " ADR 0008")}

| Slice | Blocked by |
| --- | --- |
| {{checks}} | - |
| {{switch}} | {{checks}} |

## Acceptance criteria
- [ ] All sub-issues are closed.
`;

function plan(parent: Record<string, unknown>, bodies = {}) {
  const folder = mkdtempSync(join(tmpdir(), "bloom-issue-split-"));
  const files: Record<string, string> = {
    "parent.md": parentBody,
    "checks.md": slice("Checks that {{switch}} requires."),
    "switch.md": slice("The switch, after {{checks}}."),
    ...bodies,
  };
  for (const [name, text] of Object.entries(files))
    writeFileSync(join(folder, name), text);
  const manifest = join(folder, "split.json");
  writeFileSync(
    manifest,
    JSON.stringify({
      parent: { key: "parent", body: "parent.md", ...parent },
      tickets: [
        {
          key: "switch",
          title: "The switch",
          body: "switch.md",
          priority: "Medium",
          state: "ready-for-agent",
          blockedBy: ["checks"],
        },
        {
          key: "checks",
          title: "The checks",
          body: "checks.md",
          priority: "Medium",
          state: "ready-for-agent",
        },
      ],
    }),
  );
  return { folder, manifest };
}

const existingParent = (): Saved => ({
  title: "Old parent",
  body: "Old",
  labels: ["enhancement", "needs-triage"],
  parent: null,
  blockedBy: [],
});

test("creates slices in blocker order under an existing parent, then fills every reference", () => {
  const fake = github({ issues: { 91: existingParent() }, existing: [2] });
  const { manifest } = plan({
    number: 91,
    state: "ready-for-agent",
    parent: 2,
  });

  const outcome = splitIssues([manifest], fake.runner);

  expect(outcome.stderr).toBeUndefined();
  expect(JSON.parse(outcome.stdout ?? "")).toEqual({
    parent: 91,
    checks: 42,
    switch: 43,
  });
  expect(fake.issues.get(43)).toMatchObject({
    parent: 91,
    blockedBy: [42],
    body: slice("The switch, after #42.").replace("{{parent}}", "#91"),
  });
  expect(fake.issues.get(42)?.body).toContain("Checks that #43 requires.");
  expect(fake.issues.get(91)).toMatchObject({
    parent: 2,
    labels: ["enhancement", "ready-for-agent"],
  });
  expect(fake.issues.get(91)?.body).toContain("| #42 | - |\n| #43 | #42 |");
});

test("creates a new parent as a linted parent ticket", () => {
  const fake = github();
  const { manifest } = plan({ title: "Parent", priority: "Medium" });

  expect(JSON.parse(splitIssues([manifest], fake.runner).stdout ?? "")).toEqual(
    { parent: 42, checks: 43, switch: 44 },
  );
  expect(fake.issues.get(43)?.parent).toBe(42);
});

test("writes nothing when a body fails lint or names an unknown key", () => {
  for (const bodies of [
    { "checks.md": slice("Checks for #A.") },
    { "checks.md": slice("Checks for {{nope}}.") },
  ]) {
    const fake = github({ issues: { 91: existingParent() } });
    const { manifest } = plan({ number: 91 }, bodies);

    expect(splitIssues([manifest], fake.runner).status).toBe(1);
    expect(fake.writes()).toEqual([]);
  }
});

test("resumes after a failure without creating an issue twice", () => {
  const fake = github({
    issues: { 91: existingParent() },
    fail: "dependencies/blocked_by",
  });
  const { manifest } = plan({ number: 91 });

  const first = splitIssues([manifest], fake.runner);
  expect(first.status).toBe(1);
  expect(first.stderr).toContain("rerun pnpm issue:split");
  expect(existsSync(manifest.replace(".json", ".state.json"))).toBe(true);

  const second = splitIssues([manifest], fake.runner);

  expect(second.stderr).toBeUndefined();
  expect(JSON.parse(second.stdout ?? "")).toEqual({
    parent: 91,
    checks: 42,
    switch: 43,
  });
  expect(
    fake.calls.filter(({ line }) => line.startsWith("gh issue create")),
  ).toHaveLength(2);
  expect(
    JSON.parse(readFileSync(manifest.replace(".json", ".state.json"), "utf8")),
  ).toMatchObject({ switch: { number: 43, created: true, final: true } });
});
