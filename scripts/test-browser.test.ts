import { expect, test } from "vitest";
import { listSpecs, recordedTimes, splitSpecs } from "./lib/browser-shards.ts";
import { playwrightArgs } from "./test-browser.ts";

const shards = ["1/3", "2/3", "3/3"];

test("every spec file runs in exactly one shard, one without a recorded time included", () => {
  const unrecorded = "nested/new.journey.spec.ts";
  const files = [...listSpecs(), unrecorded];
  expect(recordedTimes()).not.toHaveProperty([unrecorded]);

  const selected = shards.flatMap((shard) =>
    playwrightArgs([`--shard=${shard}`], files)
      .slice(3)
      .map((pattern) => new RegExp(pattern)),
  );

  expect(
    files.map((file) => [
      file,
      selected.filter((pattern) =>
        pattern.test(`/repo/apps/web/browser-tests/${file}`),
      ).length,
    ]),
  ).toEqual(files.map((file) => [file, 1]));
});

test("splits spec files by recorded time, counting the average for one without", () => {
  const times = { "slow.spec.ts": 60, "b.spec.ts": 30, "c.spec.ts": 30 };

  expect(
    splitSpecs(
      ["b.spec.ts", "c.spec.ts", "new.spec.ts", "slow.spec.ts"],
      times,
      2,
    ),
  ).toEqual([
    { files: ["slow.spec.ts", "c.spec.ts"], time: 90 },
    { files: ["new.spec.ts", "b.spec.ts"], time: 70 },
  ]);
});

test("passes every argument to Playwright when no shard is asked for", () => {
  expect(playwrightArgs(["today.journey.spec.ts", "--headed"])).toEqual([
    "test",
    "--config",
    "browser-tests",
    "today.journey.spec.ts",
    "--headed",
  ]);
});

test.each([
  [["--shard=4/3"]],
  [["--shard=0/3"]],
  [["--shard", "1/3"]],
  [["--shard=1/3", "today.journey.spec.ts"]],
])("refuses %j", (args) => {
  expect(() => playwrightArgs(args)).toThrow("Usage: pnpm test:browser");
});
