import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { markdownSteps } from "./verify-markdown.ts";

test("runs the steps of the Markdown checks job", () => {
  const workflow = readFileSync(
    new URL("../.github/workflows/verify.yml", import.meta.url),
    "utf8",
  );
  const job = /^ {2}markdown:\n(?: {4}.*\n|\n)+/m.exec(workflow)?.[0] ?? "";
  const ownSteps = job.replace(/^ {6}- &\w+\n(?: {8}.*\n)+/gm, "");
  const runs = [...ownSteps.matchAll(/^ +(?:- )?run: (.+)$/gm)].map(
    ([, command]) => command,
  );

  expect(job).toContain("name: Markdown checks");
  expect(markdownSteps).toEqual(runs);
});
