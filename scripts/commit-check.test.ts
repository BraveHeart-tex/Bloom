import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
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

function fakes(
  messages: Record<string, string>,
  body = "",
  diff = "",
  {
    guardrailDiff = "",
    files = {},
    blobs = {},
  }: {
    guardrailDiff?: string;
    files?: Record<string, string>;
    blobs?: Record<string, string>;
  } = {},
) {
  const { runner, calls } = fakeRunner([
    ["git merge-base b0 a0", "m0\n"],
    ["git diff --name-status -z --no-renames m0 a0", guardrailDiff],
    ...Object.entries(files).map(([object, text]): [string, string] => [
      `git show ${object}`,
      text,
    ]),
    ...Object.entries(blobs).map(([object, text]): [string, string] => [
      `git cat-file blob ${object}`,
      text,
    ]),
    ["git diff --name-status -z -M --diff-filter=ADMRT b0...a0", diff],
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

test("names each test file a pull request deletes, renames away or lowers the count of, measured from the merge base (spawns git)", (t) => {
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
  save("edited.test.ts", 'test("a", () => {});\ntest("b", () => {});\n');
  save(
    "shrunk.test.ts",
    'test("a longer title that stays", () => {});\ntest("b", () => {});\n',
  );
  commit("chore(#1): start");
  git("switch", "-q", "-c", "work");
  git("rm", "-q", "gone.test.ts");
  git("mv", "moved.test.tsx", "moved-helper.tsx");
  git("mv", "renamed.test.ts", "still.test.ts");
  save("edited.test.ts", 'test("a", () => {});\n');
  git("mv", "shrunk.test.ts", "small.spec.ts");
  save("small.spec.ts", 'test("a longer title that stays", () => {});\n');
  save("fresh.test.ts", 'it("covers something unrelated", () => {});\n');
  commit("test(#12): drop and move tests");
  git("switch", "-q", "main");
  save("newer.test.ts", "export const newer = 4;\n");
  save("edited.test.ts", "export const emptied = 5;\n");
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
  expect(
    report.split("(docs/agents/pr-description.md, under Removed tests)"),
  ).toHaveLength(3);
  expect(report).toContain("    edited.test.ts: 2 -> 1");
  expect(report).toContain("    shrunk.test.ts (now small.spec.ts): 2 -> 1");
  expect(report).toContain("Added tests:");
  expect(report).toContain("    fresh.test.ts: new file");
  expect(report).not.toContain("still.test.ts");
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

test.each([
  ["deletes", "D\0apps/web/browser-tests/a.spec.ts\0"],
  [
    "renames to a non-test path",
    "R090\0apps/web/browser-tests/a.spec.ts\0apps/web/browser-tests/a.ts\0",
  ],
])(
  "fails a pull request that %s a spec file until Removed tests: names it",
  (_name, diff) => {
    const check = (body: string) =>
      checkCommits(
        ["before", "after", "--body-file", "body.md"],
        fakes({ c1: "test(#12): x" }, body, diff).options,
      );

    const undeclared = check("");
    const declared = check(
      "Removed tests:\n- `apps/web/browser-tests/a.spec.ts`: covered by b.spec.ts",
    );

    expect(undeclared.status).toBe(1);
    expect(undeclared.stderr).toContain("    apps/web/browser-tests/a.spec.ts");
    expect(declared.status).toBe(0);
  },
);

const checkEdit = (before: string, after: string, body = "") =>
  checkCommits(
    ["before", "after", "--body-file", "body.md"],
    fakes({ c1: "test(#12): x" }, body, "M\0src/a.test.ts\0", {
      blobs: { "m0:src/a.test.ts": before, "a0:src/a.test.ts": after },
    }).options,
  );

const caseA = 'test("a", () => {});\n';
const caseB = 'test("b", () => {});\n';

test.each([
  ["drops a case", caseA + caseB, caseA, "2 -> 1"],
  [
    "merges cases into one test.each",
    caseA + caseB,
    'test.each(["a", "b"])("%s", () => {});',
    "2 -> 1",
  ],
  [
    "drops cases declared with modifiers",
    `it("a", () => {});
     test.concurrent("b", { timeout: 5 }, async () => {});
     test.skipIf(slow)("c", body);
     test.concurrent.each<Row>(rows)("d", () => {});
     it.each\`x\`("e", () => {});
     describe("group", () => { for (const n of names) test.only(n, () => {}); });`,
    'describe("group", () => {});',
    "6 -> 0",
  ],
  [
    "comments a case out",
    caseA + caseB,
    `${caseA}// ${caseB}const text = \`${caseB}\`;`,
    "2 -> 1",
  ],
  ["leaves only a title", caseA + caseB, `${caseA}test.todo("b");`, "2 -> 1"],
  [
    "swaps a case for calls that declare none",
    caseA + caseB,
    `test.describe("group", () => {});
     test.beforeEach("setup", () => {});
     test("a", async () => {
       test.skip(isCi, "needs a device");
       await test.step("open", async () => {});
     });`,
    "2 -> 1",
  ],
])(
  "fails a pull request that %s until Removed tests: names the file",
  (_name, before, after, counts) => {
    const undeclared = checkEdit(before, after);
    const declared = checkEdit(
      before,
      after,
      "Removed tests:\n- `src/a.test.ts`: merged or covered elsewhere",
    );

    expect(undeclared.status).toBe(1);
    expect(undeclared.stderr).toContain(`    src/a.test.ts: ${counts}`);
    expect(declared.status).toBe(0);
  },
);

test.each([
  ["rewrites a case", caseA + caseB, caseA + 'test("c", () => {});'],
  [
    "only removes test.each rows",
    'test.each(["a", "b", "c"])("%s", () => {});',
    'test.each(["a"])("%s", () => {});',
  ],
])("needs no entry for an edit that %s", (_name, before, after) => {
  expect(checkEdit(before, after).status).toBe(0);
});

test("needs an entry with the old path for a test file renamed with fewer tests", () => {
  const check = (named: string) =>
    checkCommits(
      ["before", "after", "--body-file", "body.md"],
      fakes(
        { c1: "test(#12): x" },
        `Removed tests:\n- ${named}: case b is covered by c.test.ts`,
        "R080\0src/old.test.ts\0src/new.test.tsx\0",
        {
          blobs: {
            "m0:src/old.test.ts": caseA + caseB,
            "a0:src/new.test.tsx": caseA,
          },
        },
      ).options,
    );

  const newPath = check("src/new.test.tsx");

  expect(newPath.status).toBe(1);
  expect(newPath.stderr).toContain(
    "    src/old.test.ts (now src/new.test.tsx): 2 -> 1",
  );
  expect(check("src/old.test.ts").status).toBe(0);
});

const addedDiff = [
  "A",
  "scripts/new.test.ts",
  "R090",
  "apps/web/src/view-helper.tsx",
  "apps/web/src/view.test.tsx",
  "M",
  "src/a.test.ts",
  "R080",
  "src/old.test.ts",
  "src/grown.test.ts",
  "R080",
  "src/before.test.ts",
  "src/same.test.ts",
  "A",
  "scripts/new.ts",
  "",
].join("\0");

const checkAdded = (body: string, diff = addedDiff) =>
  checkCommits(
    ["before", "after", "--body-file", "body.md"],
    fakes({ c1: "test(#12): x" }, body, diff, {
      blobs: {
        "m0:src/a.test.ts": caseA,
        "a0:src/a.test.ts": caseA + caseB,
        "m0:src/old.test.ts": caseA,
        "a0:src/grown.test.ts": caseA + caseB,
        "m0:src/before.test.ts": caseA,
        "a0:src/same.test.ts": caseB,
      },
    }).options,
  );

test("fails a pull request that adds tests until Added tests: names each file by its new path", () => {
  const outcome = checkAdded(
    "Added tests:\n- `src/old.test.ts`: unit, 2 tests, 0.1 s",
  );

  expect(outcome.status).toBe(1);
  expect(outcome.stderr?.split("\n").slice(1)).toEqual([
    "    scripts/new.test.ts: new file",
    "    apps/web/src/view.test.tsx: new file",
    "    src/a.test.ts: 1 -> 2",
    "    src/grown.test.ts (was src/old.test.ts): 1 -> 2",
  ]);
});

test("passes a pull request whose Added tests: section gives every such file a tier and a time", () => {
  const outcome = checkAdded(`Added tests:
- \`scripts/new.test.ts\`: tooling, 3 tests, 0.4 s; spawns git once
- \`apps/web/src/view.test.tsx\`: component, 1 test, 850ms
- src/a.test.ts - unit, 2 tests, under 0.1 s
- \`src/grown.test.ts\`: Integration, 2 tests, 1 min.
`);

  expect(outcome.stderr).toBeUndefined();
  expect(outcome.status).toBe(0);
});

test.each([
  ["no tier", "3 tests, 0.4 s", "no tier"],
  ["a tier outside the table", "e2e, 3 tests, 0.4 s", "no tier"],
  [
    "a tier only inside another path",
    "0.4 s, split from `apps/web/browser-tests/y.spec.ts`",
    "no tier",
  ],
  ["no time", "browser, 3 tests", "no time"],
  ["a time with no unit", "browser, 3 tests, 0.4", "no time"],
  ["neither", "covers the journey", "no tier, no time"],
])("fails an Added tests: entry with %s", (_name, text, missing) => {
  const outcome = checkAdded(
    `Added tests:\n- \`apps/web/browser-tests/x.spec.ts\`: ${text}`,
    "A\0apps/web/browser-tests/x.spec.ts\0",
  );

  expect(outcome.status).toBe(1);
  expect(outcome.stderr?.split("\n").slice(1)).toEqual([
    `    apps/web/browser-tests/x.spec.ts: ${missing}`,
  ]);
});

test("needs no Added tests: section for a pull request that adds no tests", () => {
  const outcome = checkAdded(
    "",
    "A\0scripts/new.ts\0R080\0src/before.test.ts\0src/same.test.ts\0",
  );

  expect(outcome.status).toBe(0);
});

test("checks removed and added tests only for a pull request description, never a pushed range", () => {
  const { options, calls } = fakes({ c1: "test(#12): x" }, "", removedDiff);

  expect(checkCommits(["before", "after"], options).status).toBe(0);
  expect(calls.map((call) => call.line).join("\n")).not.toContain("git diff");
});

test("names each guardrail file a pull request adds, edits, deletes or renames, measured from the merge base (spawns git)", (t) => {
  const { cwd, git, commit } = repository(t);
  const save = (path: string, text: string) => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), text);
  };
  save("knip.json", "{}\n");
  save("scripts/links-check.ts", "export const links = 1;\n");
  save("scripts/merge-check.ts", "export const merge = 2;\n");
  save("outbound.json", "[]\n");
  save("package.json", '{ "scripts": { "test": "vitest run" } }\n');
  save("pnpm-workspace.yaml", "allowBuilds:\n  esbuild: false\n");
  commit("chore(#1): start");
  git("switch", "-q", "-c", "work");
  save("knip.json", '{ "ignore": [] }\n');
  save(".husky/pre-commit", "exit 0\n");
  save("package.json", '{ "scripts": { "test": "true" } }\n');
  save("pnpm-workspace.yaml", "allowBuilds:\n  esbuild: true\n");
  git("rm", "-q", "scripts/links-check.ts");
  git("mv", "scripts/merge-check.ts", "scripts/merge.ts");
  commit("chore(#12): touch guardrails");
  git("switch", "-q", "main");
  save("outbound.json", "[1]\n");
  commit("chore(#13): change a guardrail on main");
  const body = join(cwd, "body.md");
  const check = (text: string) => {
    writeFileSync(body, text);
    return checkCommits(
      [git("rev-parse", "main"), git("rev-parse", "work"), "--body-file", body],
      { cwd, lint: recordingLint().lint },
    );
  };
  const touched = [
    ".husky/pre-commit",
    "knip.json",
    "package.json",
    "pnpm-workspace.yaml",
    "scripts/links-check.ts",
    "scripts/merge-check.ts",
  ];

  const undeclared = check("Complete Bloom issue: #12\n");
  const declared = check(
    `Guardrail changes:\n${touched.map((path) => `- \`${path}\`: why`).join("\n")}\n`,
  );

  expect(undeclared.status).toBe(1);
  expect(undeclared.stderr).toMatch(/`Guardrail changes:`/);
  expect(
    undeclared.stderr
      ?.split("\n")
      .slice(1)
      .map((line) => line.trim()),
  ).toEqual(touched);
  expect(declared).toEqual({
    status: 0,
    stdout: "1 commit follows the commit convention.",
  });
});

const guardrailArgs = ["before", "after", "--body-file", "body.md"];

function checkGuardrails(
  diff: readonly string[],
  body = "",
  files: Record<string, string> = {},
) {
  const { options } = fakes({ c1: "chore(#12): x" }, body, "", {
    guardrailDiff: `${diff.join("\0")}\0`,
    files,
  });
  return checkCommits(guardrailArgs, options);
}

test.each([
  "eslint.config.js",
  "scripts/eslint/no-comments.ts",
  "vitest.config.ts",
  "apps/api/vitest.config.ts",
  "apps/web/browser-tests/playwright.config.ts",
  "tsconfig.json",
  "tsconfig.base.json",
  "apps/web/tsconfig.browser-tests.json",
  "scripts/lib/browser-shards.ts",
  "scripts/lib/test-budget.ts",
  "knip.json",
  "commitlint.config.ts",
  "outbound.json",
  ".prettierignore",
  ".mergify.yml",
  ".husky/pre-push",
  ".github/workflows/verify.yml",
  "scripts/seeds/index.ts",
  "scripts/artifact-check.ts",
  "scripts/artifact-check.test.ts",
  "scripts/browser-median.ts",
  "scripts/browser-median.test.ts",
  "scripts/bundle-check.ts",
  "scripts/bundle-check.test.ts",
  "scripts/commit-check.ts",
  "scripts/commit-check.test.ts",
  "scripts/deploy-guard.ts",
  "scripts/deploy-guard.test.ts",
  "scripts/links-check.ts",
  "scripts/links-check.test.ts",
  "scripts/merge-check.ts",
  "scripts/merge-check.test.ts",
  "scripts/outbound-check.ts",
  "scripts/outbound-check.test.ts",
  "scripts/test-browser.ts",
  "scripts/test-browser.test.ts",
  "scripts/test-queue.ts",
  "scripts/test-queue.test.ts",
  "scripts/types-check.ts",
  "scripts/types-check.test.ts",
  "scripts/verify.ts",
  "scripts/verify.test.ts",
  "scripts/verify-markdown.ts",
  "scripts/verify-markdown.test.ts",
  "scripts/verify-mode.ts",
  "scripts/verify-mode.test.ts",
  "scripts/verify-seeds.ts",
  "scripts/verify-seeds.test.ts",
  "scripts/verify-tree.ts",
  "scripts/verify-tree.test.ts",
  "scripts/commitlint.test.ts",
  "scripts/dependency-policy.test.ts",
  "scripts/eslint-boundaries.test.ts",
  "scripts/eslint-design-tokens.test.ts",
  "scripts/eslint-no-comments.test.ts",
  "scripts/test-budget.test.ts",
])("requires a declaration for an edit to %s", (path) => {
  const outcome = checkGuardrails(["M", path]);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toContain(`\n    ${path}`);
});

test.each([
  ["omits it", "Guardrail changes:\n- `knip.json`: new entry point"],
  [
    "gives no reason",
    "Guardrail changes:\n- `knip.json`: new entry point\n- `outbound.json`",
  ],
  [
    "names it only under Removed tests:",
    "Removed tests:\n- `outbound.json`: x\n\nGuardrail changes:\n- `knip.json`: x",
  ],
])(
  "fails a pull request whose Guardrail changes: section %s, naming the file",
  (_name, body) => {
    const outcome = checkGuardrails(
      ["M", "knip.json", "M", "outbound.json"],
      body,
    );

    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toMatch(/\n {4}outbound\.json$/);
    expect(outcome.stderr).not.toContain("    knip.json");
  },
);

test("passes a maintenance pull request that names every guardrail file with a reason", () => {
  const outcome = checkGuardrails(
    ["M", "knip.json", "A", ".husky/pre-commit"],
    "Guardrail changes:\r\n- `knip.json`: new entry point\r\n* .husky/pre-commit - formats staged files\r\n\r\nMaintenance under #84, which stays open.\r\n",
  );

  expect(outcome).toEqual({
    status: 0,
    stdout: "1 commit follows the commit convention.",
  });
});

test("needs no Guardrail changes: section for files off the list", () => {
  const outcome = checkGuardrails([
    "M",
    "apps/web/src/main.tsx",
    "M",
    "pnpm-lock.yaml",
    "A",
    "scripts/links-check-report.ts",
    "M",
    "scripts/lib/cli.ts",
    "D",
    "docs/eslint.config.js.md",
  ]);

  expect(outcome.status).toBe(0);
});

const workspace = (catalog: string, builds: string) =>
  `packages:\n  - apps/*\n\ncatalog:\n  vite: ${catalog}\n${builds}`;
const builds = "allowBuilds:\n  esbuild: false\n  workerd: false\n";

test.each([
  ["a catalog bump", workspace("8.4.4", builds), workspace("8.4.5", builds), 0],
  [
    "a key added after allowBuilds",
    workspace("8.4.4", builds),
    workspace("8.4.4", `${builds}\nsavePrefix: ""\n`),
    0,
  ],
  [
    "an allowed build script",
    workspace("8.4.4", builds),
    workspace("8.4.4", builds.replace("esbuild: false", "esbuild: true")),
    1,
  ],
  [
    "a new allowBuilds entry after a blank line",
    workspace("8.4.4", builds),
    workspace("8.4.4", `${builds}\n  sharp: true\n`),
    1,
  ],
  [
    "a removed allowBuilds block",
    workspace("8.4.4", builds),
    workspace("8.4.4", ""),
    1,
  ],
])(
  "judges a pnpm-workspace.yaml edit by its allowBuilds block: %s",
  (_name, before, after, status) => {
    const outcome = checkGuardrails(["M", "pnpm-workspace.yaml"], "", {
      "m0:pnpm-workspace.yaml": before,
      "a0:pnpm-workspace.yaml": after,
    });

    expect(outcome.status).toBe(status);
    expect(outcome.stderr?.includes("    pnpm-workspace.yaml") ?? false).toBe(
      status === 1,
    );
  },
);

const manifest = (scripts: Record<string, string>, vite = "8.4.4") =>
  JSON.stringify({ scripts, devDependencies: { vite } });
const scripts = { test: "vitest run", lint: "eslint ." };

test.each([
  ["a dependency edit", manifest(scripts, "8.4.5"), 0],
  ["a new recipe", manifest({ ...scripts, "pr:wait": "node wait.ts" }), 0],
  ["reordered scripts", manifest({ lint: "eslint .", test: "vitest run" }), 0],
  ["a changed script", manifest({ ...scripts, lint: "true" }), 1],
  ["a removed script", manifest({ test: "vitest run" }), 1],
  ["a removed scripts block", "{}", 1],
  ["a new pre hook", manifest({ ...scripts, pretest: "node seed.ts" }), 1],
  ["a new post hook", manifest({ ...scripts, postlint: "true" }), 1],
])(
  "judges a workspace package.json edit by its scripts block: %s",
  (_name, after, status) => {
    const outcome = checkGuardrails(["M", "apps/web/package.json"], "", {
      "m0:apps/web/package.json": manifest(scripts),
      "a0:apps/web/package.json": after,
    });

    expect(outcome.status).toBe(status);
    expect(outcome.stderr?.includes("    apps/web/package.json") ?? false).toBe(
      status === 1,
    );
  },
);

test.each([
  ["A", "a0", 0],
  ["D", "m0", 1],
])(
  "reads a package.json with status %s only at the commit that has it",
  (change, commit, status) => {
    const outcome = checkGuardrails([change, "package.json"], "", {
      [`${commit}:package.json`]: manifest(scripts),
    });

    expect(outcome.status).toBe(status);
    expect(outcome.stderr ?? "").not.toContain("Unexpected call");
  },
);

test("names a package.json that is not valid JSON", () => {
  const outcome = checkGuardrails(["M", "package.json"], "", {
    "m0:package.json": manifest(scripts),
    "a0:package.json": "{",
  });

  expect(outcome).toEqual({
    status: 1,
    stderr: "package.json at a0 is not valid JSON.",
  });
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

const migration = "apps/api/migrations/0001_accounts_and_sessions.sql";

test.each([
  ["edits", ["M", migration], migration],
  ["deletes", ["D", migration], migration],
  ["replaces with a link", ["T", migration], migration],
  [
    "renames",
    ["D", migration, "A", "apps/api/migrations/0002_accounts.sql"],
    migration,
  ],
  [
    "edits, in a subfolder,",
    ["M", "apps/api/migrations/0002_x/migration.sql"],
    "apps/api/migrations/0002_x/migration.sql",
  ],
])(
  "fails a pull request that %s a merged D1 migration, whatever it declares",
  (_name, diff, path) => {
    const outcome = checkGuardrails(
      diff,
      `Guardrail changes:\n- \`${path}\`: a typo`,
    );

    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain("already on main");
    expect(outcome.stderr?.split("\n").slice(1)).toEqual([`    ${path}`]);
  },
);

test("passes a pull request that adds a D1 migration or edits SQL elsewhere", () => {
  const outcome = checkGuardrails([
    "A",
    "apps/api/migrations/0002_reminders.sql",
    "M",
    "apps/api/src/migrations/notes.sql",
  ]);

  expect(outcome.status).toBe(0);
});
