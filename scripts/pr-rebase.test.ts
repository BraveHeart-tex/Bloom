import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { commandRunner, type Runner } from "./lib/runner.ts";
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
const applying = "9".repeat(40);
const guardrail = "scripts/commit-check.ts";
const patch = (line: number, blob: string, added = "strict", context = "a") =>
  `diff --git a/${guardrail} b/${guardrail}\nindex ${blob}..${blob}1 100644\n--- a/${guardrail}\n+++ b/${guardrail}\n@@ -${String(line)} +${String(line)},2 @@ function near${String(line)}() {\n ${context}\n+${added}\n`;

const conflictHunk = (text: string) =>
  `diff --cc file\n--- a/file\n+++ b/file\n@@@ -1,1 -1,1 +1,5 @@@\n++<<<<<<< HEAD\n +${text}\n++=======\n+ theirs\n++>>>>>>> 71078d6\n`;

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
  hunks?: Record<string, string>;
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
    ["rev-parse REBASE_HEAD", `${applying}\n`],
    [`merge-base ${onMain.slice(0, 39)}H ${applying}`, `${"f".repeat(40)}\n`],
    ["log --format=%h %s ffff", "1234567 docs(#3): reword (#4)\n"],
    [
      "diff --cc",
      ({ args }) => options.hunks?.[args.at(-1) ?? ""] ?? conflictHunk("one"),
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
    [
      "diff --name-only --diff-filter=U",
      Object.keys(options.hunks ?? { "docs/spec/README.md": "" })
        .map((path) => `${path}\0`)
        .join(""),
    ],
    [
      `log -1 --format=%h %s ${applying}`,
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
  read: () => "",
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

test("a conflict stop prints each file's commits and hunks and the files both sides changed (spawns git)", async () => {
  const repo = realpathSync(mkdtempSync(join(tmpdir(), "bloom-pr-rebase-")));
  onTestFinished(() => {
    rmSync(repo, { recursive: true, force: true });
  });
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: "pipe" });
  const commit = (subject: string, files: Record<string, string | null>) => {
    for (const [name, text] of Object.entries(files))
      if (text === null) rmSync(join(repo, name));
      else writeFileSync(join(repo, name), text);
    git("add", "-A");
    git("commit", "-qm", subject);
  };
  const middle = "2\n3\n4\n5\n6\n7\n8\n";
  git("init", "-qb", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.com");
  git("config", "commit.gpgsign", "false");
  git("config", "core.hooksPath", "/dev/null");
  commit("chore: before", {
    "both.txt": "old\n",
    "clean.txt": `1\n${middle}9\n`,
    "gone.txt": "old\n",
  });
  git("switch", "-qc", branch);
  commit(title, {
    "both.txt": "from the PR\n",
    "clean.txt": `1\n${middle}nine\n`,
    "gone.txt": "kept by the PR\n",
    "only-pr.txt": "x\n",
  });
  const head = git("rev-parse", "HEAD").trim();
  git("switch", "-q", "main");
  commit("fix(#1): both (#2)", { "both.txt": "from main\n" });
  commit("fix(#3): clean (#4)", {
    "clean.txt": `one\n${middle}9\n`,
    "only-main.txt": "x\n",
  });
  commit("fix(#5): drop gone (#6)", { "gone.txt": null });
  git("update-ref", "refs/remotes/origin/main", "main");
  git("worktree", "add", "-q", join(repo, "linked"), branch);

  const real = commandRunner(repo);
  const runner: Runner = {
    ...real,
    text(command, args, input) {
      if (command === "gh")
        return JSON.stringify({
          ...{ number: 7, url, state: "OPEN", isCrossRepository: false, title },
          ...{ baseRefName: "main", headRefName: branch, headRefOid: head },
          body: evidenceBody,
        });
      return args.includes("fetch") ? "" : real.text(command, args, input);
    },
  };
  const stop = () =>
    prRebase("7", {
      ...{ runner, exists: existsSync, cwd: repo },
      read: (path) => readFileSync(path, "utf8"),
    });

  const outcome = await stop();

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(
    /- both\.txt\n {2}- \w+ fix\(#1\): both \(#2\)\n- gone\.txt\n {2}- \w+ fix\(#5\): drop gone \(#6\)\n/,
  );
  expect(outcome.stderr).toMatch(
    /<<<<<<< .*\n.*from main\n.*=======\n.*from the PR\n.*>>>>>>> /,
  );
  expect(outcome.stderr).toContain(
    "gone.txt: no conflict hunks, git status is DU",
  );
  expect(outcome.stderr).toMatch(/semantic conflict:\n- clean\.txt\n\n/);
  expect(outcome.stderr).not.toContain("only-");

  const later = git("commit-tree", "-p", "main", "-m", "later", "main^{tree}");
  git("update-ref", "refs/remotes/origin/main", later.trim());

  expect(await stop()).toEqual(outcome);
});

test("a conflict stop with long hunks prints at most 7,000 characters and names what it cut", async () => {
  const { runner } = setup({
    based: false,
    rebase: failedRun("CONFLICT"),
    hunks: {
      "long.md": conflictHunk("l".repeat(9000)),
      "short.md": conflictHunk("brief"),
      "wide.md": conflictHunk("w\n".repeat(9000)),
    },
  });

  const { stderr = "" } = await prRebase("7", deps(runner));

  expect(stderr.length).toBeLessThanOrEqual(7000);
  expect(stderr.length).toBeGreaterThan(6500);
  expect(stderr).toMatch(/long\.md: cut, \d+ of 9\d+ characters shown/);
  expect(stderr).toMatch(/wide\.md: cut, \d+ of 18\d+ characters shown/);
  expect(stderr).not.toContain("short.md: cut");
  expect(stderr).toContain("+brief");
  expect(stderr.match(/- 1234567 docs\(#3\): reword \(#4\)/g)).toHaveLength(3);
  expect(stderr).toContain("pnpm pr:rebase 7 again");
});

test("a conflict stop keeps every file name and commit when they leave no room for hunks", async () => {
  const names = Array.from(
    { length: 60 },
    (_, index) => `docs/${"n".repeat(80)}-${String(index)}.md`,
  );
  const { runner } = setup({
    based: false,
    rebase: failedRun("CONFLICT"),
    hunks: Object.fromEntries(names.map((name) => [name, conflictHunk("x")])),
  });

  const { stderr = "" } = await prRebase("7", deps(runner));

  for (const name of names)
    expect(stderr).toContain(`- ${name}\n  - 1234567 docs(#3): reword (#4)`);
  expect(stderr).toContain("All hunks were cut");
  expect(stderr).not.toContain("<<<<<<<");
  expect(stderr).toContain("pnpm pr:rebase 7 again");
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
