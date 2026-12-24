import { expect, test } from "vitest";
import { changedFiles, netSourceLines } from "./lib/pr-size.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

test("counts added minus deleted lines of source files only", () => {
  const files = [
    { path: "apps/web/src/x.ts", additions: 30, deletions: 5 },
    { path: "scripts/y.ts", additions: 2, deletions: 9 },
    { path: "apps/web/src/x.test.ts", additions: 80, deletions: 0 },
    { path: "apps/web/src/test-support/fake.ts", additions: 12, deletions: 0 },
    {
      path: "apps/web/browser-tests/local-commands.spec.ts",
      additions: 67,
      deletions: 0,
    },
    {
      path: "apps/web/browser-tests/harness/main.ts",
      additions: 21,
      deletions: 6,
    },
    { path: "docs/spec/README.md", additions: 20, deletions: 2 },
    { path: "pnpm-lock.yaml", additions: 400, deletions: 10 },
    {
      path: "apps/api/worker-configuration.d.ts",
      additions: 900,
      deletions: 0,
    },
  ];

  expect(netSourceLines(files)).toBe(18);
});

test("reads the branch's files from its merge base, a rename under its new path and a binary file as no lines", () => {
  const { runner, calls } = fakeRunner([
    ["git merge-base origin/main HEAD", "m0\n"],
    [
      "git diff",
      [
        "30\t5\tapps/web/src/x.ts",
        "4\t1\t",
        "scripts/old.ts",
        "scripts/new.test.ts",
        "-\t-\tapps/web/public/icon.png",
        "",
      ].join("\0"),
    ],
  ]);

  expect(changedFiles(runner)).toEqual([
    { path: "apps/web/src/x.ts", additions: 30, deletions: 5 },
    { path: "scripts/new.test.ts", additions: 4, deletions: 1 },
    { path: "apps/web/public/icon.png", additions: 0, deletions: 0 },
  ]);
  expect(calls.at(-1)?.args).toEqual([
    ...["diff", "--numstat", "-z", "-M", "m0", "HEAD"],
  ]);
});
