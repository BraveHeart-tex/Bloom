import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { prRebase } from "./pr-rebase.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const root = "/repo";
const tree = "/repo/.claude/worktrees/issue-7";
const old = "b".repeat(40);
const rebased = "c".repeat(40);
const url = "https://github.com/BraveHeart-tex/Bloom/pull/7";
const branch = "feat/issue-7-thing";
const evidenceBody = `Complete Bloom issue: #7\n\n## Evidence\n\nHead commit: ${old}\n- proof\n`;

const title = "feat(#7): one";
const rebasedBody = evidenceBody.replace(old, rebased);

const approved = "d".repeat(40);
const onMain = "e".repeat(40);
const guardrail = "scripts/commit-check.ts";
const patch = (line: number, blob: string, added = "strict", context = "a") =>
  `diff --git a/${guardrail} b/${guardrail}\nindex ${blob}..${blob}1 100644\n--- a/${guardrail}\n+++ b/${guardrail}\n@@ -${String(line)} +${String(line)},2 @@ function near${String(line)}() {\n ${context}\n+${added}\n`;

const failedRun = (output = "") => ({ status: 1, output });

interface Setup {
  body?: string;
  base?: string;
  listed?: boolean;
  dirty?: boolean;
  local?: string;
  localSubjects?: string;
  prSubjects?: string;
  main?: string;
  applying?: string;
  based?: boolean;
  rebase?: { status: number; output: string };
  verify?: { status: number; output: string };
  commitCheck?: (body: string, title: string) => boolean;
  push?: { status: number; output: string };
  restore?: { status: number; output: string };
  patches?: Record<string, Record<string, string>>;
}

function setup(options: Setup = {}) {
  let moved = false;
  const view = JSON.stringify({
    number: 7,
    url,
    state: "OPEN",
    isCrossRepository: false,
    baseRefName: options.base ?? "main",
    title,
    headRefName: branch,
    headRefOid: old,
    body: options.body ?? evidenceBody,
  });
  const worktrees = [
    `worktree ${root}\nHEAD ${"a".repeat(40)}\nbranch refs/heads/main`,
    ...(options.listed === false
      ? []
      : [`worktree ${tree}\nHEAD ${old}\nbranch refs/heads/${branch}`]),
  ].join("\n\n");
  const fake = fakeRunner([
    ["gh pr view 7", view],
    ["--git-common-dir", `${root}/.git\n`],
    ["fetch origin", ""],
    ["worktree list --porcelain", worktrees],
    ["show-ref", failedRun()],
    ["worktree add", ""],
    ["--git-path rebase-merge", `${root}/.git/worktrees/x/rebase-merge\n`],
    ["--git-path rebase-apply", `${root}/.git/worktrees/x/rebase-apply\n`],
    ["status --porcelain", options.dirty ? " M a.ts\n" : ""],
    ["rev-parse HEAD", () => `${moved ? rebased : (options.local ?? old)}\n`],
    [
      "log --reverse --format=%s origin/main..HEAD",
      options.localSubjects ?? "feat(#7): one\n",
    ],
    [
      `log --reverse --format=%s origin/main..${old}`,
      options.prSubjects ?? "feat(#7): one\n",
    ],
    [`log --format=%h %s ${old}..origin/main`, options.main ?? ""],
    [
      "merge-base --is-ancestor",
      options.based === false ? failedRun() : { status: 0, output: "" },
    ],
    [
      "rebase origin/main",
      () => {
        const result = options.rebase ?? { status: 0, output: "" };
        moved = result.status === 0;
        return result;
      },
    ],
    [
      "rev-parse --verify",
      ({ line }) =>
        line.includes("d".repeat(7)) ? `${approved}\n` : failedRun("unknown"),
    ],
    [
      "merge-base origin/main",
      ({ args }) => `${onMain.slice(0, 39)}${args.at(-1)?.[0] ?? ""}\n`,
    ],
    [
      "diff --name-status",
      ({ args }) =>
        Object.keys(options.patches?.[args.at(-1) ?? ""] ?? {})
          .map((path) => `M\0${path}\0`)
          .join(""),
    ],
    [
      "diff --binary",
      ({ args }) => {
        const [base = "", commit = "", , path = ""] = args.slice(-4);
        expect(base).toBe(`${onMain.slice(0, 39)}${commit[0] ?? ""}`);
        return options.patches?.[commit]?.[path] ?? "";
      },
    ],
    ["diff --name-only --diff-filter=U", "docs/spec/README.md\n"],
    [
      "log -1 --format=%h %s REBASE_HEAD",
      `71078d6 ${options.applying ?? "feat(#7): one"}\n`,
    ],
    [
      "pnpm --dir",
      ({ args }) => {
        if (args.includes("verify"))
          return options.verify ?? { status: 0, output: "" };
        const value = (flag: string) => args[args.indexOf(flag) + 1] ?? "";
        const body = readFileSync(value("--body-file"), "utf8");
        const passes = options.commitCheck?.(body, value("--title")) ?? true;
        return passes ? { status: 0, output: "" } : failedRun("bad metadata");
      },
    ],
    ["push --force-with-lease", options.push ?? { status: 0, output: "" }],
    [
      `gh pr edit ${url} --body-file -`,
      ({ input }) =>
        options.restore && input === evidenceBody ? options.restore : "",
    ],
  ]);
  return fake;
}

const deps = (
  runner: ReturnType<typeof fakeRunner>["runner"],
  mid = false,
) => ({
  runner,
  cwd: root,
  exists: (path: string) => mid && path.endsWith("rebase-merge"),
});

const lines = <T extends { line: string }>(calls: T[], part: string) =>
  calls.filter((call) => call.line.includes(part));

test("rebases in the PR's worktree, verifies, pushes with a lease and sets the Head commit", async () => {
  const { runner, calls } = setup({ based: false });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toContain(`Head commit set to ${rebased}.`);
  expect(lines(calls, `git -C ${tree} rebase origin/main`)).toHaveLength(1);
  expect(lines(calls, `pnpm --dir ${tree} verify`)).toHaveLength(1);
  expect(
    lines(calls, `pnpm --dir ${tree} commit:check origin/main HEAD`),
  ).toHaveLength(1);
  expect(lines(calls, "push")[0]?.line).toBe(
    `git -C ${tree} push --force-with-lease=refs/heads/${branch}:${old} origin HEAD:refs/heads/${branch}`,
  );
  expect(lines(calls, "gh pr edit").map(({ input }) => input)).toEqual([
    rebasedBody,
  ]);
});

test("updates the description before it pushes", async () => {
  const { runner, calls } = setup({ based: false });

  await prRebase("7", deps(runner));

  expect(calls.slice(-2).map(({ line }) => line)).toEqual([
    `gh pr edit ${url} --body-file -`,
    expect.stringContaining("push --force-with-lease"),
  ]);
});

test("refuses a PR whose base is not main before it runs git", async () => {
  const { runner, calls } = setup({ base: "feat/issue-6-lower", based: false });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("base is feat/issue-6-lower, not main");
  expect(calls).toHaveLength(1);
});

test.each([
  {
    name: "refreshed description",
    commitCheck: (body: string) => body !== rebasedBody,
  },
  {
    name: "title",
    commitCheck: (_: string, checked: string) => checked !== title,
  },
])(
  "pushes nothing and leaves the description alone when the $name fails commit:check",
  async ({ commitCheck }) => {
    const { runner, calls } = setup({ based: false, commitCheck });

    const outcome = await prRebase("7", deps(runner));

    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain("pnpm commit:check failed");
    expect(outcome.stderr).toContain("bad metadata");
    expect(lines(calls, "push")).toHaveLength(0);
    expect(lines(calls, "gh pr edit")).toHaveLength(0);
  },
);

test("restores the old description when the push fails", async () => {
  const { runner, calls } = setup({
    based: false,
    push: failedRun("stale info"),
  });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("stale info");
  expect(outcome.stderr).not.toContain("unpushed");
  expect(lines(calls, "gh pr edit").map(({ input }) => input)).toEqual([
    rebasedBody,
    evidenceBody,
  ]);
});

test("says the description names an unpushed commit when the restore fails too", async () => {
  const { runner } = setup({
    based: false,
    push: failedRun("stale info"),
    restore: failedRun("gh is offline"),
  });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("stale info");
  expect(outcome.stderr).toContain(`names the unpushed commit ${rebased}`);
  expect(outcome.stderr).toContain("gh is offline");
});

test("stops on a conflict naming the files and the commit, and pushes nothing", async () => {
  const { runner, calls } = setup({
    based: false,
    rebase: failedRun("CONFLICT"),
  });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(`applying 71078d6 feat(#7): one`);
  expect(outcome.stderr).toContain("- docs/spec/README.md");
  expect(outcome.stderr).toContain("pnpm pr:rebase 7 again");
  expect(outcome.stderr).not.toContain("already landed");
  expect(lines(calls, "push")).toHaveLength(0);
  expect(lines(calls, "verify")).toHaveLength(0);
});

test("a rerun while the rebase is still stopped reports the conflict again", async () => {
  const { runner, calls } = setup({ based: false });

  const outcome = await prRebase("7", deps(runner, true));

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("- docs/spec/README.md");
  expect(lines(calls, "rebase origin/main")).toHaveLength(0);
});

test("a rerun after rebase --continue verifies and pushes without rebasing again", async () => {
  const { runner, calls } = setup({ local: rebased });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(0);
  expect(lines(calls, "rebase origin/main")).toHaveLength(0);
  expect(lines(calls, "push --force-with-lease")).toHaveLength(1);
});

test("leaves a PR already on origin/main untouched", async () => {
  const { runner, calls } = setup();

  const outcome = await prRebase("7", deps(runner));

  expect(outcome).toEqual({
    status: 0,
    stdout: `${url} is already on origin/main at ${old}; nothing pushed.`,
  });
  expect(lines(calls, "verify")).toHaveLength(0);
  expect(lines(calls, "push")).toHaveLength(0);
});

test("pushes nothing when pnpm verify fails", async () => {
  const { runner, calls } = setup({
    based: false,
    verify: failedRun("lint failed"),
  });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("pnpm verify failed");
  expect(outcome.stderr).toContain("lint failed");
  expect(lines(calls, "push")).toHaveLength(0);
});

test("refuses a local branch whose commits differ from the PR's", async () => {
  const { runner, calls } = setup({
    local: rebased,
    localSubjects: "wip\nfeat(#7): one\n",
  });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("commits differ from the PR's");
  expect(lines(calls, "rebase origin/main")).toHaveLength(0);
});

const stacked = {
  prSubjects: "feat(#5): schema\nfeat(#6): boundary\nfeat(#7): one\n",
  main: [
    "29bcfc4 feat(#6): boundary (#97)",
    "28124ac chore(#91): seeds (#93)",
    "2f3cbb3 feat(#5): schema (#96)",
  ].join("\n"),
};

test("a conflict on a landed commit names its commit on origin/main", async () => {
  const { runner } = setup({
    ...stacked,
    based: false,
    rebase: failedRun("CONFLICT"),
    applying: "feat(#6): boundary",
  });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(
    "already landed on origin/main as 29bcfc4 feat(#6): boundary (#97)",
  );
});

test("a rerun after skipping landed commits verifies, pushes and names each on origin/main", async () => {
  const { runner, calls } = setup({ ...stacked, local: rebased });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toContain(
    "- 2f3cbb3 feat(#5): schema (#96)\n- 29bcfc4 feat(#6): boundary (#97)",
  );
  expect(outcome.stdout).not.toContain("commits the PR did not have");
  expect(lines(calls, `pnpm --dir ${tree} verify`)).toHaveLength(1);
  expect(lines(calls, "push --force-with-lease")).toHaveLength(1);
});

test.each([
  { name: "is absent from", main: "2f3cbb3 feat(#5): schema (#96)" },
  {
    name: "only resembles one on",
    main: "2f3cbb3 feat(#5): schema (#96)\n29bcfc4 feat(#6): boundary checks (#97)",
  },
  {
    name: "has no PR number on",
    main: "2f3cbb3 feat(#5): schema (#96)\n29bcfc4 feat(#6): boundary",
  },
])(
  "refuses and pushes nothing when a missing PR commit $name origin/main",
  async ({ main }) => {
    const { runner, calls } = setup({ ...stacked, main, local: rebased });

    const outcome = await prRebase("7", deps(runner));

    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain("commits differ from the PR's");
    expect(outcome.stderr).toContain("- feat(#6): boundary");
    expect(lines(calls, "verify")).toHaveLength(0);
    expect(lines(calls, "push")).toHaveLength(0);
  },
);

test("pushes and names a local fix commit after the PR's commits", async () => {
  const { runner, calls } = setup({
    local: rebased,
    localSubjects: "feat(#7): one\nfix(#7): repair the merge\n",
  });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toContain("- fix(#7): repair the merge");
  expect(lines(calls, "push --force-with-lease")).toHaveLength(1);
});

test("refuses uncommitted changes", async () => {
  const { runner } = setup({ dirty: true });

  expect(await prRebase("7", deps(runner))).toEqual({
    status: 1,
    stderr: `${tree} has uncommitted changes.`,
  });
});

test("checks out a branch no worktree has into .claude/worktrees/pr-<n>", async () => {
  const { runner, calls } = setup({ listed: false, based: false });

  await prRebase("7", deps(runner));

  expect(lines(calls, "worktree add")[0]?.line).toBe(
    `git -C ${root} worktree add --track -b ${branch} ${root}/.claude/worktrees/pr-7 origin/${branch}`,
  );
});

test("a PR without ## Evidence is pushed and its description left alone", async () => {
  const { runner, calls } = setup({
    based: false,
    body: "Maintenance under #84, which stays open.\n",
  });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.stdout).toContain("no ## Evidence section");
  expect(lines(calls, "gh pr edit")).toHaveLength(0);
});

test("pushes a guardrail patch that differs only in line numbers, hunk headings and blobs", async () => {
  const { runner, calls } = setup({
    based: false,
    patches: {
      [old]: { [guardrail]: patch(10, "aaa"), "knip.json": "landed" },
      [rebased]: { [guardrail]: patch(25, "bbb"), "README.md": "text" },
    },
  });

  const outcome = await prRebase("7", deps(runner));

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toContain("guardrail patch unchanged");
  expect(outcome.stdout).toContain("no longer changes:\n- knip.json");
  expect(lines(calls, "push --force-with-lease")).toHaveLength(1);
});

test.each([
  ["changed", { [guardrail]: patch(10, "aaa") }, patch(10, "bbb", "loose")],
  [
    "changed",
    { [guardrail]: patch(10, "aaa") },
    patch(10, "bbb", "strict", "b"),
  ],
  ["new", {}, patch(10, "bbb")],
])(
  "stops on a %s guardrail patch, printing it (%#)",
  async (kind, before, after) => {
    const { runner, calls } = setup({
      based: false,
      patches: { [old]: before, [rebased]: { [guardrail]: after } },
    });

    const outcome = await prRebase("7", deps(runner));

    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain(`- ${guardrail} (${kind})`);
    expect(outcome.stderr).toContain(after);
    expect(outcome.stderr).toContain(`--guardrails-approved ${rebased}`);
    expect(lines(calls, `pnpm --dir ${tree} verify`)).toHaveLength(1);
    expect(lines(calls, "push --force-with-lease")).toHaveLength(0);
    expect(lines(calls, "gh pr edit")).toHaveLength(0);
  },
);

test("an approved rerun verifies and pushes the approved patch from another commit", async () => {
  const { runner, calls } = setup({
    based: false,
    patches: {
      [old]: { [guardrail]: patch(10, "aaa") },
      [approved]: { [guardrail]: patch(12, "bbb", "loose") },
      [rebased]: { [guardrail]: patch(30, "ccc", "loose") },
    },
  });

  const outcome = await prRebase("7", deps(runner), approved.slice(0, 7));

  expect(outcome.status).toBe(0);
  expect(outcome.stdout).toContain(
    `guardrail patch unchanged since approval of ${approved}`,
  );
  expect(lines(calls, `pnpm --dir ${tree} verify`)).toHaveLength(1);
  expect(lines(calls, "push --force-with-lease")).toHaveLength(1);
});

test("an approval of another patch pushes nothing, even when the PR's old head matches", async () => {
  const { runner, calls } = setup({
    based: false,
    patches: {
      [old]: { [guardrail]: patch(10, "aaa") },
      [approved]: { [guardrail]: patch(10, "bbb", "loose") },
      [rebased]: { [guardrail]: patch(10, "ccc") },
    },
  });

  const outcome = await prRebase("7", deps(runner), approved);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(`- ${guardrail} (changed)`);
  expect(lines(calls, "push --force-with-lease")).toHaveLength(0);
  expect(lines(calls, "gh pr edit")).toHaveLength(0);
});

test.each(["HEAD", "f".repeat(40)])(
  "refuses %s as an approved commit before it verifies",
  async (commit) => {
    const { runner, calls } = setup({ based: false });

    const outcome = await prRebase("7", deps(runner), commit);

    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain("--guardrails-approved");
    expect(lines(calls, "pnpm")).toHaveLength(0);
  },
);
