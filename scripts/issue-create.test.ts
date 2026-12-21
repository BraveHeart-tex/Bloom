import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { createIssue } from "./issue-create.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const repo = "BraveHeart-tex/Bloom";
const url = (n: number) => `https://github.com/${repo}/issues/${String(n)}`;

const body = `**Area:** Foundation and delivery · **Executor:** coding agent
**Traceability:** Part of #70
Blocking relationships are set as native issue dependencies.

## What to build
A recipe.

## Read
- \`docs/agents/issue-tracker.md\`

## Preserve
- \`pnpm verify\` stays the single entry point.

## Acceptance criteria
- [ ] The recipe runs.

## Escalate when
- A gate would weaken.
`;

let bodyFile = "";
let otherBodyFile = "";
beforeAll(() => {
  const folder = mkdtempSync(join(tmpdir(), "bloom-issue-create-"));
  bodyFile = join(folder, "body.md");
  otherBodyFile = join(folder, "other.md");
  writeFileSync(bodyFile, body);
  writeFileSync(otherBodyFile, body.replace("A recipe.", "Another recipe."));
});

interface Saved {
  title: string;
  body: string;
  labels: string[];
  parent: number | null;
  blockedBy: number[];
}

/**
 * A fake GitHub holding issues, their relations and the Bloom Project, answering the calls the
 * recipe makes. `fail` makes the first call containing its text throw.
 */
function github(
  options: {
    issues?: Record<number, Saved>;
    fail?: string;
    noPriority?: boolean;
  } = {},
) {
  const issues = new Map<number, Saved>(
    Object.entries(options.issues ?? {}).map(([n, saved]) => [
      Number(n),
      saved,
    ]),
  );
  const existing = new Set([7, 8, 9]);
  const items = new Map<
    number,
    { status: string | null; priority: string | null }
  >();
  let fail = options.fail;
  const field = (name: string, values: string[]) => ({
    id: `${name}-field`,
    options: values.map((value) => ({ id: `${name}:${value}`, name: value })),
  });
  const flag = (args: readonly string[], name: string) =>
    args[args.indexOf(name) + 1] ?? "";
  const json = (value: unknown) => JSON.stringify(value);

  const { runner, calls } = fakeRunner([
    [
      "",
      ({ line, args }) => {
        if (fail && line.includes(fail)) {
          fail = undefined;
          throw new Error(`${line.slice(0, 40)} failed: injected`);
        }
        if (line.startsWith("gh issue create")) {
          const number = 42;
          issues.set(number, {
            title: flag(args, "--title"),
            body: readFileSync(flag(args, "--body-file"), "utf8"),
            labels: args.flatMap((arg, i) =>
              arg === "--label" ? [args[i + 1] ?? ""] : [],
            ),
            parent: null,
            blockedBy: [],
          });
          return `${url(number)}\n`;
        }
        if (line.startsWith("gh issue view")) {
          const number = Number(args[2]);
          const saved = issues.get(number);
          if (!saved)
            throw new Error("gh issue view failed: Could not resolve");
          return json({
            number,
            url: url(number),
            title: saved.title,
            body: saved.body,
            labels: saved.labels.map((name) => ({ name })),
            parent: saved.parent ? { number: saved.parent } : null,
            blockedBy: { nodes: saved.blockedBy.map((n) => ({ number: n })) },
          });
        }
        const post =
          /^gh api --method POST repos\/\S+\/issues\/(\d+)\/(\S+)/.exec(line);
        if (post) {
          const target = issues.get(Number(post[1]));
          const id = Number(flag(args, "-F").split("=")[1]) - 1000;
          if (post[2] === "sub_issues") {
            const child = issues.get(id);
            if (child) child.parent = Number(post[1]);
          } else target?.blockedBy.push(id);
          return "{}";
        }
        const rest = /^gh api repos\/\S+\/issues\/(\d+)$/.exec(line);
        if (rest) {
          const number = Number(rest[1]);
          if (!existing.has(number) && !issues.has(number))
            throw new Error("gh api repos/ failed: Not Found (HTTP 404)");
          return json({ id: 1000 + number, number });
        }
        if (line.includes("query BloomProject(")) {
          return json({
            data: {
              user: {
                projectV2: {
                  id: "project-1",
                  title: "Bloom",
                  status: field("status", [
                    "Backlog",
                    "To Do",
                    "In Progress",
                    "In Review",
                    "Done",
                    "Canceled",
                  ]),
                  priority: options.noPriority
                    ? null
                    : field("priority", ["Urgent", "High", "Medium", "Low"]),
                },
              },
            },
          });
        }
        if (line.includes("query BloomProjectIssue(")) {
          const number = Number(/filter=#(\d+)/.exec(line)?.[1]);
          const nodes = items.has(number)
            ? [
                {
                  id: `item-${String(number)}`,
                  content: { number, repository: { nameWithOwner: repo } },
                },
              ]
            : [];
          return json({
            data: {
              node: {
                items: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes,
                },
              },
            },
          });
        }
        if (line.includes("query BloomProjectItem(")) {
          const number = Number(/id=item-(\d+)/.exec(line)?.[1]);
          const item = items.get(number);
          return json({
            data: {
              node: {
                project: { id: "project-1" },
                status: item?.status ? { name: item.status } : null,
                priority: item?.priority ? { name: item.priority } : null,
              },
            },
          });
        }
        if (line.startsWith("gh project item-add")) {
          const number = Number(flag(args, "--url").split("/").at(-1));
          items.set(number, { status: null, priority: null });
          return json({ id: `item-${String(number)}` });
        }
        if (line.startsWith("gh project item-edit")) {
          const item = items.get(Number(flag(args, "--id").slice(5)));
          const [name, value] = flag(args, "--single-select-option-id").split(
            ":",
          );
          if (item && name === "status") item.status = value ?? null;
          if (item && name === "priority") item.priority = value ?? null;
          return "";
        }
        throw new Error(`Unexpected call: ${line}`);
      },
    ],
  ]);
  const writes = () =>
    calls.filter(({ line }) =>
      /^gh (?:issue create|api --method|project item-(?:add|edit))/.test(line),
    );
  return { runner, calls, issues, items, writes };
}

const inputs = (extra: string[] = []) => [
  ...["--title", "Recipes: a test", "--body-file", bodyFile],
  ...["--priority", "High", ...extra],
];

test("creates the issue with its state label, Project item, Priority, Status and relations", () => {
  const fake = github();

  const outcome = createIssue(
    inputs(["--state", "ready-for-agent", "--category", "enhancement"]).concat([
      "--parent",
      "7",
      "--blocked-by",
      "8,9",
    ]),
    fake.runner,
  );

  expect(outcome.stderr).toBeUndefined();
  expect(outcome.status).toBe(0);
  expect(JSON.parse(outcome.stdout ?? "")).toEqual({
    number: 42,
    url: url(42),
    labels: ["enhancement", "ready-for-agent"],
    status: "To Do",
    priority: "High",
    parent: 7,
    blockedBy: [8, 9],
  });
  expect(fake.issues.get(42)).toEqual({
    title: "Recipes: a test",
    body,
    labels: ["enhancement", "ready-for-agent"],
    parent: 7,
    blockedBy: [8, 9],
  });
  expect(fake.items.get(42)).toEqual({ status: "To Do", priority: "High" });
});

test.each([
  [[]],
  [
    [
      "--title",
      "T",
      "--body-file",
      "/nonexistent/body.md",
      "--priority",
      "High",
    ],
  ],
  [inputs(["--state", "ready"])],
  [inputs(["--category", "chore"])],
  [inputs(["--parent", "0"])],
  [inputs(["--blocked-by", "8,8"])],
  [inputs(["--blocked-by", "8,"])],
  [inputs(["--parent", "8", "--blocked-by", "8"])],
  [inputs(["--resume", "7", "--parent", "7"])],
  [inputs(["--resume", url(42)])],
  [inputs(["--milestone", "M1"])],
  [inputs(["--title", "Again"])],
  [inputs(["--state"])],
  [["--title", "T", "--body-file", "BODY", "--priority", "Critical"]],
])("writes nothing and calls no command for invalid inputs %j", (args) => {
  const fake = github();

  const outcome = createIssue(
    args.map((arg) => (arg === "BODY" ? bodyFile : arg)),
    fake.runner,
  );

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(/\S/);
  expect(fake.calls).toEqual([]);
});

test("writes nothing when the body fails the ticket lint, naming each problem", () => {
  const fake = github();

  const broken = createIssue(
    ["--title", "T", "--body-file", "/dev/null", "--priority", "High"],
    fake.runner,
  );

  expect(broken.status).toBe(1);
  expect(broken.stderr).toContain("The body fails pnpm ticket:lint:");
  expect(broken.stderr).toContain("- The ticket needs a ## Read section.");
  expect(fake.calls).toEqual([]);
});

test("writes nothing when the Project lacks the Priority field", () => {
  const fake = github({ noPriority: true });

  const outcome = createIssue(inputs(), fake.runner);

  expect(outcome).toEqual({
    status: 1,
    stderr: "Bloom Project has no Priority option named High.",
  });
  expect(fake.writes()).toEqual([]);
});

test("writes nothing when a relation target is not an issue", () => {
  const fake = github();

  const outcome = createIssue(inputs(["--blocked-by", "8,404"]), fake.runner);

  expect(outcome).toEqual({
    status: 1,
    stderr: `#404 is not an issue in ${repo}.`,
  });
  expect(fake.writes()).toEqual([]);
});

const created = (overrides: Partial<Saved> = {}): Saved => ({
  title: "Recipes: a test",
  body,
  labels: ["needs-triage"],
  parent: 7,
  blockedBy: [8],
  ...overrides,
});

test("a resume with identical inputs after a full create writes nothing", () => {
  const fake = github();
  const args = inputs(["--parent", "7", "--blocked-by", "8"]);
  expect(createIssue(args, fake.runner).status).toBe(0);
  const before = fake.writes().length;

  const outcome = createIssue([...args, "--resume", "42"], fake.runner);

  expect(outcome.status).toBe(0);
  expect(JSON.parse(outcome.stdout ?? "")).toMatchObject({
    number: 42,
    status: "Backlog",
  });
  expect(fake.writes()).toHaveLength(before);
});

test.each([
  [["--title", "Recipes: other"], "#42 has a different title."],
  [["--body-file", "OTHER"], "#42 has a different body."],
  [
    ["--state", "ready-for-agent"],
    "#42 has labels needs-triage, not ready-for-agent.",
  ],
  [["--parent", "9"], "#42 has parent #7, not #9."],
  [["--blocked-by", "9"], "#42 is also blocked by #8."],
])("refuses a resume whose inputs differ: %j", (change, reason) => {
  const fake = github({ issues: { 42: created() } });
  const base: Record<string, string> = {
    "--title": "Recipes: a test",
    "--body-file": bodyFile,
    "--priority": "High",
    "--parent": "7",
    "--blocked-by": "8",
  };
  const [flag = "", value = ""] = change;
  base[flag] = value === "OTHER" ? otherBodyFile : value;

  const outcome = createIssue(
    [...Object.entries(base).flat(), "--resume", "42"],
    fake.runner,
  );

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(`Not resuming: ${reason}`);
  expect(outcome.stderr).not.toContain("Rerun with");
  expect(fake.writes()).toEqual([]);
});

test.each(["sub_issues", "dependencies/blocked_by", "item-add", "item-edit"])(
  "a failure at %s names the issue, and a resume finishes it without a second issue",
  (step) => {
    const fake = github({ fail: step });
    const args = inputs(["--parent", "7", "--blocked-by", "8"]);

    const failedRun = createIssue(args, fake.runner);
    const resumed = createIssue([...args, "--resume", "42"], fake.runner);

    expect(failedRun.status).toBe(1);
    expect(failedRun.stderr).toContain(
      `${url(42)} exists. Rerun with the same inputs and --resume 42.`,
    );
    expect(resumed.status).toBe(0);
    expect(
      fake.calls.filter(({ line }) => line.startsWith("gh issue create")),
    ).toHaveLength(1);
    expect(fake.issues.get(42)).toMatchObject({ parent: 7, blockedBy: [8] });
    expect(fake.items.get(42)).toEqual({ status: "Backlog", priority: "High" });
  },
);
