import { expect, test } from "vitest";
import { issueStatus } from "./issue-status.ts";
import { github, type Saved } from "./test-support/fake-github.ts";
import { fakeRunner, projectRoutes } from "./test-support/fake-runner.ts";

const issue = (labels: string[]): Saved => ({
  title: "A ticket",
  body: "Body",
  labels,
  parent: null,
  blockedBy: [],
});

test.each([
  ["ready-for-agent", "To Do"],
  ["ready-for-human", "To Do"],
  ["needs-info", "Backlog"],
  ["wontfix", "Canceled"],
])("makes %s the only triage label and sets Status %s", (label, status) => {
  const fake = github({
    issues: { 73: issue(["enhancement", "needs-triage"]) },
  });

  const outcome = issueStatus(["73", label], fake.runner);

  expect(outcome).toEqual({
    status: 0,
    stdout: `#73 label: ${label}, Status: ${status}`,
  });
  expect(fake.issues.get(73)?.labels).toEqual(["enhancement", label]);
  expect(fake.items.get(73)?.status).toBe(status);
});

test("edits no label when the triage label is already the only one", () => {
  const fake = github({ issues: { 73: issue(["ready-for-agent"]) } });

  expect(issueStatus(["73", "ready-for-agent"], fake.runner).status).toBe(0);
  expect(fake.calls.some(({ line }) => line.startsWith("gh issue edit"))).toBe(
    false,
  );
});

test("sets only the Status when given a Status", () => {
  const { runner, calls } = fakeRunner(projectRoutes);

  const outcome = issueStatus(["73", "In Review"], runner);

  expect(outcome).toEqual({ status: 0, stdout: "#73 Status: In Review" });
  expect(calls.at(-1)?.line).toBe(
    "gh project item-edit --id item-73 --project-id project-1 --field-id status-field --single-select-option-id option-review",
  );
});

test.each([
  [["73"]],
  [["73", "Ready"]],
  [["x", "To Do"]],
  [["73", "To Do", "x"]],
])("refuses %j without calling GitHub", (args) => {
  const { runner, calls } = fakeRunner(projectRoutes);

  expect(issueStatus(args, runner).status).toBe(1);
  expect(calls).toEqual([]);
});
