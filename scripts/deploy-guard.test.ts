import { expect, test } from "vitest";
import { checkCurrent, checkPush, runDeployGuard } from "./deploy-guard.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const zero = "0".repeat(40);
const blob = "b".repeat(40);
const deployed = "1".repeat(40);
const main = "2".repeat(40);
const docs = "3".repeat(40);
const code = "4".repeat(40);
const entry = (header: string, path: string) => `${header}\0${path}\0`;
const edit = (path: string) => entry(`:100644 100644 ${blob} ${blob} M`, path);
const add = (path: string) => entry(`:000000 100644 ${zero} ${blob} A`, path);

function history(
  commits: Record<string, string | Error>,
  {
    ancestor = "",
    list = Object.keys(commits),
  }: { ancestor?: string | Error; list?: string[] } = {},
) {
  return fakeRunner([
    ["git merge-base --is-ancestor", ancestor],
    ["git rev-list", list.map((sha) => `${sha}\n`).join("")],
    [
      "git diff-tree",
      ({ args }) => {
        const reply = commits[args.at(-1) ?? ""];
        if (reply === undefined) throw new Error(`no commit ${String(args)}`);
        if (reply instanceof Error) throw reply;
        return reply;
      },
    ],
  ]);
}

test("allows the commit that is main's head without reading its diff", () => {
  const { runner, calls } = history({});

  expect(checkCurrent({ sha: main, main }, runner)).toEqual({
    allowed: true,
    reason: `${main} is main's head`,
  });
  expect(calls.map((call) => call.args[0])).toEqual(["merge-base"]);
});

test("allows a commit followed only by allowlisted Markdown commits", () => {
  const { runner, calls } = history({
    [docs]: edit("docs/deployment.md"),
    [main]: add("docs/adr/0011-new.md") + edit("README.md"),
  });

  expect(checkCurrent({ sha: deployed, main }, runner)).toEqual({
    allowed: true,
    reason: `only allowlisted Markdown changed in 2 commit(s) after ${deployed}`,
  });
  expect(calls.map((call) => call.args)).toEqual([
    ["merge-base", "--is-ancestor", deployed, main],
    ["rev-list", "--reverse", `${deployed}..${main}`],
    [
      "diff-tree",
      "-r",
      "-z",
      "--raw",
      "-M",
      "--no-abbrev",
      "--no-commit-id",
      docs,
    ],
    [
      "diff-tree",
      "-r",
      "-z",
      "--raw",
      "-M",
      "--no-abbrev",
      "--no-commit-id",
      main,
    ],
  ]);
});

test("rejects a commit superseded by a runtime change, even one reverted later", () => {
  const { runner } = history({
    [code]: edit("apps/api/src/index.ts"),
    [docs]: edit("docs/deployment.md"),
    [main]: edit("apps/api/src/index.ts"),
  });

  expect(checkCurrent({ sha: deployed, main }, runner)).toEqual({
    allowed: false,
    reason: `superseded by ${code}: apps/api/src/index.ts is outside the Markdown allowlist`,
  });
});

test.each([
  [
    "docs/dependencies.md",
    "docs/dependencies.md is outside the Markdown allowlist",
  ],
  ["CLAUDE.md", "CLAUDE.md is outside the Markdown allowlist"],
  ["", "empty diff"],
])(
  "rejects a later commit changing %j, by verify-mode's allowlist",
  (path, why) => {
    const { runner } = history({ [main]: path ? edit(path) : "" });

    expect(checkCurrent({ sha: deployed, main }, runner)).toEqual({
      allowed: false,
      reason: `superseded by ${main}: ${why}`,
    });
  },
);

test("rejects a commit that is not an ancestor of main", () => {
  const { runner, calls } = history(
    {},
    { ancestor: new Error("git merge-base --is-ancestor failed: ") },
  );

  expect(checkCurrent({ sha: deployed, main }, runner)).toEqual({
    allowed: false,
    reason: `${deployed} is not an ancestor of main ${main}, or its history is missing`,
  });
  expect(calls).toHaveLength(1);
});

test("rejects when the history between them cannot be read", () => {
  const { runner } = fakeRunner([
    ["git merge-base --is-ancestor", ""],
    ["git rev-list", new Error("git rev-list failed: fatal: bad revision")],
  ]);

  expect(checkCurrent({ sha: deployed, main }, runner)).toEqual({
    allowed: false,
    reason: "git rev-list failed: fatal: bad revision",
  });
});

test("rejects when a later commit's diff cannot be read", () => {
  const { runner } = history({
    [main]: new Error("git diff-tree failed: fatal: bad object"),
  });

  expect(checkCurrent({ sha: deployed, main }, runner)).toEqual({
    allowed: false,
    reason: "git diff-tree failed: fatal: bad object",
  });
});

test("rejects when main is ahead but lists no commits", () => {
  const { runner } = history({}, { list: [] });

  expect(checkCurrent({ sha: deployed, main }, runner)).toEqual({
    allowed: false,
    reason: `no commits listed between ${deployed} and ${main}`,
  });
});

test.each([
  ["a short commit", { sha: "abc123", main }],
  ["a missing main", { sha: deployed, main: undefined }],
  [
    "an uppercase commit",
    { sha: deployed.toUpperCase().replace(/1/g, "A"), main },
  ],
])("rejects %s before reading git", (_name, refs) => {
  const { runner, calls } = history({});

  expect(checkCurrent(refs, runner)).toEqual({
    allowed: false,
    reason: "expected two full commit SHAs",
  });
  expect(calls).toEqual([]);
});

test("skips a push whose every commit is allowlisted Markdown", () => {
  const { runner } = history({ [main]: edit("docs/deployment.md") });

  expect(checkPush({ before: deployed, sha: main }, runner)).toEqual({
    deploy: false,
    reason: `only allowlisted Markdown changed in 1 commit(s) after ${deployed}`,
  });
});

test.each([
  ["a runtime change", edit("apps/web/src/main.ts")],
  ["an unreadable diff", new Error("git diff-tree failed: fatal")],
])("deploys a push with %s", (_name, diff) => {
  const { runner } = history({ [main]: diff });

  expect(checkPush({ before: deployed, sha: main }, runner).deploy).toBe(true);
});

test.each([
  ["a new branch", zero],
  ["no before", undefined],
])("deploys a push with %s", (_name, before) => {
  const { runner, calls } = history({});

  expect(checkPush({ before, sha: main }, runner)).toEqual({
    deploy: true,
    reason: "the push has no earlier main commit to compare",
  });
  expect(calls).toEqual([]);
});

test("prints the decision and writes deploy=false for a Markdown-only push", () => {
  const { runner } = history({ [main]: edit("README.md") });
  const outputs: string[] = [];

  const outcome = runDeployGuard(
    ["push", deployed, main],
    { GITHUB_OUTPUT: "/out" },
    { runner, append: (path, line) => outputs.push(`${path}:${line}`) },
  );

  expect(outcome).toEqual({
    status: 0,
    stdout: `Deploy push ${main}: skip (only allowlisted Markdown changed in 1 commit(s) after ${deployed})`,
  });
  expect(outputs).toEqual(["/out:deploy=false\n"]);
});

test("exits 0 for an allowed deploy and 1 for a superseded one", () => {
  const allowed = runDeployGuard(
    ["current", main, main],
    {},
    {
      runner: history({}).runner,
      append: () => undefined,
    },
  );
  const refused = runDeployGuard(
    ["current", deployed, main],
    {},
    {
      runner: history({ [main]: edit("package.json") }).runner,
      append: () => undefined,
    },
  );

  expect(allowed).toEqual({
    status: 0,
    stdout: `Deploy ${main} allowed at main ${main}: ${main} is main's head`,
  });
  expect(refused).toEqual({
    status: 1,
    stderr: `Deploy ${deployed} refused at main ${main}: superseded by ${main}: package.json is outside the Markdown allowlist`,
  });
});

test.each([[[]], [["current", main]], [["rollback", main, main]]])(
  "refuses unknown arguments %j",
  (args) => {
    expect(
      runDeployGuard(
        args,
        {},
        { runner: history({}).runner, append: () => undefined },
      ).status,
    ).toBe(2);
  },
);
