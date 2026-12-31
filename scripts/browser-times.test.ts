import { expect, test } from "vitest";
import { recordTimes } from "./browser-times.ts";
import type { SpecTimes } from "./lib/browser-shards.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";

const line = (file: string, time: string) =>
  `Full verify (browser 1/3)\tstep\t2026-12-31T11:24:49.6406778Z   \u001B[32m✓\u001B[39m   2 [webkit] › browser-tests/${file}:67:1 › opens › a day (now) \u001B[2m(${time})\u001B[22m`;

function runs(...logs: readonly (readonly string[])[]) {
  const written: SpecTimes[] = [];
  const { runner } = fakeRunner(
    logs.flatMap((lines, index) => {
      const run = String(index + 1);
      const jobs = [
        {
          name: "Full verify (browser 1/3)",
          databaseId: Number(`${run}00`),
          conclusion: lines.length ? "success" : "failure",
        },
        { name: "Full verify (non-browser)", databaseId: 9, conclusion: "" },
      ];
      return [
        [`run view ${run} `, JSON.stringify({ jobs })],
        [`--job ${run}00 `, lines.join("\n")],
      ] as [string, string][];
    }),
  );
  const record = () =>
    recordTimes(
      logs.map((_, index) => String(index + 1)),
      runner,
      (times) => written.push(times),
    );
  return { record, written };
}

test("records the median over the runs of each spec file's total test time", async () => {
  const { record, written } = runs(
    [line("today.spec.ts", "1.5s"), line("today.spec.ts", "500ms")],
    [line("today.spec.ts", "9.0s"), line("lab.spec.ts", "1.0m")],
    [line("today.spec.ts", "3.0s"), line("lab.spec.ts", "50.0s")],
  );

  expect(await record()).toMatchObject({ status: 0 });
  expect(written).toEqual([{ "lab.spec.ts": 55, "today.spec.ts": 3 }]);
});

test("writes nothing when a run's browser job did not pass", async () => {
  const { record, written } = runs([line("today.spec.ts", "1.5s")], []);

  await expect(record()).rejects.toThrow(
    "Run 2 has no browser jobs that all passed",
  );
  expect(written).toEqual([]);
});
