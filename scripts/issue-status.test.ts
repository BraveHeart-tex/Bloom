import { expect, test } from "vitest";
import { issueStatus } from "./issue-status.ts";
import { fakeRunner, projectRoutes } from "./test-support/fake-runner.ts";

const edit = (option: string) =>
  `gh project item-edit --id item-73 --project-id project-1 --field-id status-field --single-select-option-id ${option}`;

test.each([
  ["ready-for-agent", "To Do", "option-todo"],
  ["ready-for-human", "To Do", "option-todo"],
  ["needs-info", "Backlog", "option-backlog"],
  ["wontfix", "Canceled", "option-canceled"],
  ["In Review", "In Review", "option-review"],
])("sets the Status for %s to %s", (value, status, option) => {
  const { runner, calls } = fakeRunner(projectRoutes);

  const outcome = issueStatus(["73", value], runner);

  expect(outcome).toEqual({ status: 0, stdout: `#73 Status: ${status}` });
  expect(calls.at(-1)?.line).toBe(edit(option));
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
