import { execFileSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type TestContext } from "vitest";
import { checkCommits } from "./commit-check.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

function repository(t: TestContext) {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "bloom-commit-check-")));
  t.onTestFinished(() => {
    rmSync(cwd, { recursive: true, force: true });
  });
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  let count = 0;
  const commit = (message: string) => {
    writeFileSync(join(cwd, "file.txt"), String(++count));
    git("add", "-A");
    git(
      "-c",
      "core.hooksPath=/dev/null",
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.com",
      "commit",
      "-q",
      "--cleanup=verbatim",
      "-m",
      message,
    );
    return git("rev-parse", "HEAD");
  };
  git("init", "-q", "-b", "main");
  return { cwd, git, commit };
}

function recordingLint(rejected: readonly string[] = []) {
  const linted: string[] = [];
  const lint = (message: string) => {
    linted.push(message.trimEnd());
    return rejected.includes(message.trimEnd())
      ? { status: 1, stdout: "✖   rejected by the convention" }
      : { status: 0 };
  };
  return { lint, linted };
}

test("fails a pushed range with a bad commit and names that commit (spawns git)", (t) => {
  const { cwd, commit } = repository(t);
  const before = commit("chore(#1): start");
  const good = commit("feat(#12): add x");
  const bad = commit("Update stuff");
  const withTrailer =
    "fix(#12): repair x\n\nCo-Authored-By: Fixture <fixture@example.com>";
  const trailer = commit(withTrailer);
  const after = commit("docs(#12): describe x");
  const { lint, linted } = recordingLint(["Update stuff", withTrailer]);

  const outcome = checkCommits([before, after], { cwd, lint });

  expect(outcome.status).toBe(1);
  const report = outcome.stderr ?? "";
  expect(report).toContain(`${bad.slice(0, 12)} Update stuff`);
  expect(report).toContain(`${trailer.slice(0, 12)} fix(#12): repair x`);
  expect(report).toContain("rejected by the convention");
  expect(linted).toEqual([
    "feat(#12): add x",
    "Update stuff",
    withTrailer,
    "docs(#12): describe x",
  ]);
  expect(report).not.toContain(good.slice(0, 12));
  expect(report).not.toContain(after.slice(0, 12));
  expect(report).toContain("2 of 4 commits fail");
});

test("passes a pushed range whose commits all follow the convention, whatever the base commit says (spawns git)", (t) => {
  const { cwd, commit } = repository(t);
  const before = commit("Initial commit from before the convention");
  commit("feat(#12): add x");
  const after = commit("fix(#12): repair x\n\nWhy it broke.");
  const { lint, linted } = recordingLint();

  const outcome = checkCommits([before, after], { cwd, lint });

  expect(outcome).toEqual({
    status: 0,
    stdout: "2 commits follow the commit convention.",
  });
  expect(linted).toEqual([
    "feat(#12): add x",
    "fix(#12): repair x\n\nWhy it broke.",
  ]);
});

function fakes(messages: Record<string, string>, body = "", diff = "") {
  const { runner, calls } = fakeRunner([
    ["git diff --name-status -z -M --diff-filter=DR b0...a0", diff],
    ["git rev-parse --verify --end-of-options before^{commit}", "b0\n"],
    ["git rev-parse --verify --end-of-options after^{commit}", "a0\n"],
    [
      "git rev-list --reverse --no-merges b0..a0",
      `${Object.keys(messages).join("\n")}\n`,
    ],
    ...Object.entries(messages).map(([sha, message]): [string, string] => [
      `git show --no-patch --format=%B ${sha}`,
      `${message}\n\n`,
    ]),
  ]);
  const linted: string[] = [];
  const lint = (message: string) => {
    linted.push(message);
    return message.startsWith("bad")
      ? { status: 1, stdout: "✖   subject may not be empty [subject-empty]" }
      : { status: 0 };
  };
  const readFile = (path: string) => {
    expect(path).toBe("body.md");
    return body;
  };
  return { options: { runner, lint, readFile }, calls, linted };
}

test("lints each commit of the range by its full message, merges excluded by rev-list", () => {
  const { options, calls, linted } = fakes({
    c1: "feat(#12): add x\n\nBody.",
    c2: "fix(#12): repair x",
  });

  const outcome = checkCommits(["before", "after"], options);

  expect(outcome).toEqual({
    status: 0,
    stdout: "2 commits follow the commit convention.",
  });
  expect(linted).toEqual([
    "feat(#12): add x\n\nBody.\n\n",
    "fix(#12): repair x\n\n",
  ]);
  expect(calls.map((call) => call.line)).toContain(
    "git rev-list --reverse --no-merges b0..a0",
  );
});

test("passes an empty range, such as a push of merges only", () => {
  const { options } = fakes({});

  expect(checkCommits(["before", "after"], options)).toEqual({
    status: 0,
    stdout: "0 commits follow the commit convention.",
  });
});

test.each([
  "Co-Authored-By: Example <example@example.com>",
  "  Generated with Example",
  "🤖 Generated with [Example](https://example.com)",
])("fails a pull request description with the attribution line %j", (line) => {
  const { options } = fakes(
    { c1: "feat(#12): add x" },
    `## Evidence\r\n\r\nQuoted: "Co-Authored-By: Example".\r\n\r\n${line}\r\n`,
  );

  const outcome = checkCommits(
    ["before", "after", "--body-file", "body.md"],
    options,
  );

  expect(outcome).toEqual({
    status: 1,
    stderr: `The pull request description has standalone attribution lines. Remove them:\n    ${line.trim()}`,
  });
});

test("reports failing commits and a failing description together", () => {
  const { options } = fakes(
    { c1: "bad commit", c2: "feat(#12): add x" },
    "Generated with X",
  );

  const outcome = checkCommits(
    ["--body-file", "body.md", "before", "after"],
    options,
  );

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toBe(
    [
      "1 of 2 commits fail the commit convention (docs/agents/commits.md):",
      "",
      "c1 bad commit",
      "    ✖   subject may not be empty [subject-empty]",
      "",
      "The pull request description has standalone attribution lines. Remove them:",
      "    Generated with X",
    ].join("\n"),
  );
});

test("names each test file a pull request deletes or renames away, measured from the merge base (spawns git)", (t) => {
  const { cwd, git } = repository(t);
  const save = (path: string, text: string) => {
    writeFileSync(join(cwd, path), text);
  };
  const commit = (message: string) => {
    git("add", "-A");
    git(
      "-c",
      "core.hooksPath=/dev/null",
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.com",
      "commit",
      "-q",
      "-m",
      message,
    );
  };
  save("gone.test.ts", "export const gone = 1;\n");
  save("moved.test.tsx", "export const moved = 2;\n");
  save("renamed.test.ts", "export const renamed = 3;\n");
  commit("chore(#1): start");
  git("switch", "-q", "-c", "work");
  git("rm", "-q", "gone.test.ts");
  git("mv", "moved.test.tsx", "moved-helper.tsx");
  git("mv", "renamed.test.ts", "still.test.ts");
  commit("test(#12): drop and move tests");
  git("switch", "-q", "main");
  save("newer.test.ts", "export const newer = 4;\n");
  commit("test(#13): add a test on main");
  save("body.md", "Complete Bloom issue: #12\n");

  const outcome = checkCommits(
    [
      git("rev-parse", "main"),
      git("rev-parse", "work"),
      "--body-file",
      join(cwd, "body.md"),
    ],
    { cwd, lint: recordingLint().lint },
  );

  expect(outcome.status).toBe(1);
  const report = outcome.stderr ?? "";
  expect(report).toContain("    gone.test.ts\n    moved.test.tsx");
  expect(report).toContain("Removed tests:");
  expect(report).not.toContain("renamed.test.ts");
  expect(report).not.toContain("newer.test.ts");
});

const removedDiff = [
  "D",
  "apps/web/src/a.test.ts",
  "R087",
  "apps/web/src/b.test.tsx",
  "apps/web/src/b-fixture.tsx",
  "R100",
  "packages/domain/src/c.test.ts",
  "packages/domain/src/cycles/c.test.ts",
  "D",
  "docs/old.md",
  "",
].join("\0");

test.each([
  [
    "backticked paths with a colon",
    "Removed tests:\n- `apps/web/src/a.test.ts`: covered by the journey test\n- `apps/web/src/b.test.tsx`: the fixture it exercised moved here",
  ],
  [
    "plain paths with a dash, CRLF and other sections around it",
    "Complete Bloom issue: #12\r\n\r\nRemoved tests:\r\n\r\n* apps/web/src/b.test.tsx - now a fixture\r\n* apps/web/src/a.test.ts - duplicated c.test.ts\r\n\r\n## Evidence\r\n",
  ],
])(
  "passes a pull request whose Removed tests: section names every removed test with a reason: %s",
  (_name, body) => {
    const { options } = fakes({ c1: "test(#12): x" }, body, removedDiff);

    const outcome = checkCommits(
      ["before", "after", "--body-file", "body.md"],
      options,
    );

    expect(outcome).toEqual({
      status: 0,
      stdout: "1 commit follows the commit convention.",
    });
  },
);

test.each([
  ["no section", "## Evidence\n\n- `apps/web/src/a.test.ts`: kept"],
  [
    "a section that omits one file",
    "Removed tests:\n- `apps/web/src/a.test.ts`: covered elsewhere",
  ],
  [
    "an entry with no reason",
    "Removed tests:\n- `apps/web/src/a.test.ts`: covered elsewhere\n- `apps/web/src/b.test.tsx`",
  ],
  [
    "an entry after the list has ended",
    "Removed tests:\n- `apps/web/src/a.test.ts`: covered elsewhere\n\nNotes\n- `apps/web/src/b.test.tsx`: moved",
  ],
])(
  "fails a pull request that removes a test with %s, naming the file",
  (_name, body) => {
    const { options } = fakes({ c1: "test(#12): x" }, body, removedDiff);

    const outcome = checkCommits(
      ["before", "after", "--body-file", "body.md"],
      options,
    );

    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain("    apps/web/src/b.test.tsx");
    expect(outcome.stderr).not.toContain("c.test.ts\n");
    expect(outcome.stderr).not.toContain("docs/old.md");
  },
);

test("needs no Removed tests: section for a test renamed to another test path", () => {
  const { options } = fakes(
    { c1: "test(#12): x" },
    "",
    "R100\0packages/domain/src/c.test.ts\0packages/domain/src/cycles/c.test.ts\0",
  );

  const outcome = checkCommits(
    ["before", "after", "--body-file", "body.md"],
    options,
  );

  expect(outcome.status).toBe(0);
});

test("checks removed tests only for a pull request description, never a pushed range", () => {
  const { options, calls } = fakes({ c1: "test(#12): x" }, "", removedDiff);

  expect(checkCommits(["before", "after"], options).status).toBe(0);
  expect(calls.map((call) => call.line).join("\n")).not.toContain("git diff");
});

test("refuses the null SHA a branch-creating push sends as its base", () => {
  const { options, linted } = fakes({ c1: "feat(#12): add x" });

  const outcome = checkCommits(
    ["0000000000000000000000000000000000000000", "after"],
    options,
  );

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(/^base 0{40} is the null SHA/);
  expect(linted).toEqual([]);
});

test("refuses a base that is not a commit here, telling to fetch it", () => {
  const { options } = fakes({});

  const outcome = checkCommits(["missing", "after"], options);

  expect(outcome).toEqual({
    status: 1,
    stderr:
      'base "missing" is not a commit here. Fetch it first, such as with a full-history checkout.',
  });
});

test.each([
  [[]],
  [["before"]],
  [["before", "after", "extra"]],
  [["before", "after", "--body-file"]],
  [["before", "after", "--all"]],
])("refuses the arguments %j with the usage", (args) => {
  const { options, calls } = fakes({});

  const outcome = checkCommits(args, options);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain("Usage: pnpm commit:check <base> <head>");
  expect(calls).toEqual([]);
});

const header92 = `feat(#12): ${"x".repeat(81)}`;

test.each([
  ["a valid type(#n): subject title", "feat(#12): add x"],
  ["a 92-character title", header92],
])("accepts %s", (_name, title) => {
  const { options, linted } = fakes({ c1: "feat(#12): add x" });

  const outcome = checkCommits(["before", "after", "--title", title], options);

  expect(outcome.status).toBe(0);
  expect(linted).toContain(`${title}\n`);
});

test.each([
  [
    "a title longer than 92 characters",
    `${header92}x`,
    "The pull request title has 93 characters; at most 92 fit, because GitHub appends ` (#<pr>)` to the squash commit header and commitlint allows 100.",
  ],
  [
    "a title of more than one line",
    "feat(#12): add x\nmore",
    "The pull request title must be one commit header line.",
  ],
  [
    "an empty title",
    " ",
    "The pull request title must be one commit header line.",
  ],
])("rejects %s", (_name, title, message) => {
  const { options } = fakes({ c1: "feat(#12): add x" });

  const outcome = checkCommits(["before", "after", "--title", title], options);

  expect(outcome).toEqual({ status: 1, stderr: message });
});

test("rejects a title commitlint fails, with commitlint's report", () => {
  const { options } = fakes({ c1: "feat(#12): add x" });

  const outcome = checkCommits(
    ["before", "after", "--title", "bad title"],
    options,
  );

  expect(outcome).toEqual({
    status: 1,
    stderr: [
      "The pull request title fails the commit convention (docs/agents/commits.md). It becomes the squash commit header:",
      "    ✖   subject may not be empty [subject-empty]",
    ].join("\n"),
  });
});

test("judges a pull request title with the real commitlint config (spawns commitlint)", () => {
  const withoutFakeLint = () => {
    const { runner, readFile } = fakes({}).options;
    return { runner, readFile };
  };
  const accepted = checkCommits(
    ["before", "after", "--title", "fix(#92): check pull request titles"],
    withoutFakeLint(),
  );
  const rejected = checkCommits(
    ["before", "after", "--title", "Update stuff"],
    withoutFakeLint(),
  );

  expect(accepted.status).toBe(0);
  expect(rejected.status).toBe(1);
  expect(rejected.stderr).toContain("The pull request title fails");
  expect(rejected.stderr).toContain("[type-empty]");
});

test("refuses --title without a value", () => {
  const { options, calls } = fakes({});

  const outcome = checkCommits(["before", "after", "--title"], options);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toMatch(/^--title needs the pull request title/);
  expect(calls).toEqual([]);
});

const queueDraft = {
  draft: true,
  user: { login: "mergify[bot]", type: "Bot" },
  head: {
    ref: "mergify/merge-queue/0123456789",
    repo: { full_name: "BraveHeart-tex/Bloom" },
  },
  base: { repo: { full_name: "BraveHeart-tex/Bloom" } },
};

function eventFakes(pullRequest: unknown) {
  const { options, linted } = fakes({ c1: "bad commit" }, "Generated with X");
  const readFile = (path: string) =>
    path === "event.json"
      ? JSON.stringify({ pull_request: pullRequest })
      : options.readFile(path);
  return { options: { ...options, readFile }, linted };
}

const eventArgs = [
  "before",
  "after",
  "--body-file",
  "body.md",
  "--title",
  "bad title",
  "--event-file",
  "event.json",
];

test("passes Mergify's own merge queue draft without validating it", () => {
  const { options, linted } = eventFakes(queueDraft);

  expect(checkCommits(eventArgs, options)).toEqual({
    status: 0,
    stdout:
      "Mergify merge queue draft: the queued pull request's own Merge check validated its metadata.",
  });
  expect(linted).toEqual([]);
});

test.each([
  ["not a draft", { ...queueDraft, draft: false }],
  [
    "opened by someone else",
    { ...queueDraft, user: { login: "mergify", type: "User" } },
  ],
  [
    "a user named like the bot",
    { ...queueDraft, user: { login: "mergify[bot]", type: "User" } },
  ],
  [
    "on another branch",
    {
      ...queueDraft,
      head: { ...queueDraft.head, ref: "feat/mergify/merge-queue/1" },
    },
  ],
  [
    "from a fork",
    {
      ...queueDraft,
      head: { ...queueDraft.head, repo: { full_name: "someone/Bloom" } },
    },
  ],
])("validates a pull request %s like any other", (_name, pullRequest) => {
  const { options, linted } = eventFakes(pullRequest);

  const outcome = checkCommits(eventArgs, options);

  expect(outcome.status).toBe(1);
  expect(linted).toContain("bad commit\n\n");
});

test("refuses an event file with no pull request", () => {
  const { options } = eventFakes(undefined);

  expect(checkCommits(eventArgs, options)).toEqual({
    status: 1,
    stderr: "event.json holds no pull_request event payload.",
  });
});

test("fails a description whose Evidence names a commit other than the pull request head", () => {
  const { options } = fakes(
    { c1: "feat(#12): add x" },
    "## Context\n\nHead commit: old0\n\n## Evidence\r\n\r\nHead commit: old1\r\n- Acceptance: x\r\n",
  );

  expect(
    checkCommits(["before", "after", "--body-file", "body.md"], options),
  ).toEqual({
    status: 1,
    stderr:
      "The pull request description's `## Evidence` names Head commit old1, but the pull request head is a0. Run pnpm pr:evidence-head <n> after each push.",
  });
});

test.each([
  ["names the pull request head", "## Evidence\n\nHead commit: a0\n"],
  ["has no Head commit line", "## Evidence\n\n- Acceptance: x\n"],
  ["has no Evidence section", "Head commit: old0\n"],
])("passes a description whose Evidence %s", (_, body) => {
  const { options } = fakes({ c1: "feat(#12): add x" }, body);

  expect(
    checkCommits(["before", "after", "--body-file", "body.md"], options),
  ).toEqual({ status: 0, stdout: "1 commit follows the commit convention." });
});
