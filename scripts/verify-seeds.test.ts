import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { Result } from "./lib/runner.ts";
import type { StepSeeds } from "./lib/seeds.ts";
import { registry as seeded } from "./seeds/index.ts";
import { fakeRunner } from "./test-support/fake-runner.ts";
import { classifyDiff } from "./verify-mode.ts";
import {
  appliedSeedVariable,
  staleSeeds,
  verifySeeds,
} from "./verify-seeds.ts";

const verify =
  "pnpm install --frozen-lockfile && pnpm format:check && pnpm lint";
const original: Record<string, string> = {
  "package.json": JSON.stringify({
    scripts: {
      verify,
      "format:check": "prettier --check .",
      lint: "eslint --max-warnings=0 .",
    },
  }),
  "src/index.ts": "export const status = { status: 404 };\n",
};

const registry: StepSeeds[] = [
  {
    step: "pnpm format:check",
    seeds: [
      {
        name: "Format",
        change: "`{ status: 404 }` → `{status:404}`",
        edits: [
          {
            file: "src/index.ts",
            find: "{ status: 404 }",
            replace: "{status:404}",
          },
        ],
        fails: /^\[warn\] src\/index\.ts$/,
      },
    ],
  },
  {
    step: "pnpm lint",
    seeds: [
      {
        name: "Lint",
        change: "a new file with an unused variable",
        edits: [{ file: "src/seeded.ts", create: "const seeded = 1;\n" }],
        fails: /no-unused-vars/,
      },
    ],
  },
];

function repository(
  verifyReply: (files: Map<string, string>, line: string) => Result,
) {
  const files = new Map(Object.entries(original));
  const porcelain = () =>
    [...new Set([...files.keys(), ...Object.keys(original)])]
      .filter((path) => files.get(path) !== original[path])
      .map((path) => (path in original ? ` M ${path}` : `?? ${path}`))
      .join("\n");
  const fake = fakeRunner([
    ["git status --porcelain", () => porcelain()],
    [
      "git restore",
      () => {
        for (const [path, text] of Object.entries(original))
          files.set(path, text);
        return "";
      },
    ],
    [
      "git clean -f --",
      (call) => {
        for (const path of call.args.slice(3)) files.delete(path);
        return "";
      },
    ],
    ["pnpm", (call) => verifyReply(files, call.line)],
  ]);
  const deps = {
    runner: fake.runner,
    files: {
      read: (path: string) => {
        const text = files.get(path);
        if (text === undefined) throw new Error(`ENOENT: ${path}`);
        return text;
      },
      write: (path: string, text: string) => {
        files.set(path, text);
      },
    },
  };
  return { deps, files, calls: fake.calls, porcelain };
}

function verifyOutput(files: Map<string, string>): Result {
  const lines = [`$ ${verify}`, "Done in 39ms", "$ prettier --check ."];
  if (files.get("src/index.ts")?.includes("{status:404}")) {
    lines.push("[warn] src/index.ts", "[warn] Code style issues found.");
    return { status: 1, output: lines.join("\n") };
  }
  lines.push("$ eslint --max-warnings=0 .");
  if (files.has("src/seeded.ts")) {
    lines.push(
      "/Users/someone/repo/src/seeded.ts",
      "  1:7  error  'seeded' is assigned a value but never used  no-unused-vars",
    );
    return { status: 1, output: lines.join("\n") };
  }
  return { status: 0, output: lines.join("\n") };
}

test("runs each seed through pnpm verify, prints the results table and leaves the tree clean", async () => {
  const repo = repository(verifyOutput);

  const outcome = await verifySeeds(registry, {}, repo.deps);

  expect(outcome).toEqual({
    status: 0,
    stdout: [
      "| Seed | Change | Failing step | Exit | Observed |",
      "| --- | --- | --- | --- | --- |",
      "| Format | `{ status: 404 }` → `{status:404}` | `pnpm format:check` | 1 | `[warn] src/index.ts` |",
      "| Lint | a new file with an unused variable | `pnpm lint` | 1 | `1:7  error  'seeded' is assigned a value but never used  no-unused-vars` |",
      "",
      "2 of 2 seeds behaved as expected. The working tree is clean.",
    ].join("\n"),
  });
  expect(repo.porcelain()).toBe("");
  expect(
    repo.calls
      .filter((call) => call.command === "pnpm")
      .map((call) => call.line),
  ).toEqual(["pnpm verify", "pnpm verify"]);
});

test("appends an append edit's text to the end of the file and restores it afterwards", async () => {
  const appended: StepSeeds = {
    step: "pnpm lint",
    seeds: [
      {
        name: "Appended",
        change: "an unused variable at the end of the file",
        edits: [{ file: "src/index.ts", append: "\nconst seeded = 1;\n" }],
        fails: /no-unused-vars/,
      },
    ],
  };
  const applied: (string | undefined)[] = [];
  const repo = repository((files) => {
    applied.push(files.get("src/index.ts"));
    return {
      status: 1,
      output: `$ ${verify}\n$ eslint --max-warnings=0 .\n  3:7  error  no-unused-vars`,
    };
  });

  const outcome = await verifySeeds([appended], {}, repo.deps);

  expect(outcome.status).toBe(0);
  expect(applied).toEqual([
    "export const status = { status: 404 };\n\nconst seeded = 1;\n",
  ]);
  expect(repo.files.get("src/index.ts")).toBe(original["src/index.ts"]);
  expect(repo.porcelain()).toBe("");
});

const passing = (): Result => ({ status: 0, output: `$ ${verify}\n` });

test("refuses a dirty working tree before seeding anything", async () => {
  const repo = repository(verifyOutput);
  repo.files.set("src/index.ts", "// local work\n");

  const outcome = await verifySeeds(registry, {}, repo.deps);

  expect(outcome).toEqual({
    status: 1,
    stderr:
      "The working tree is not clean. Commit or stash these changes first:\n M src/index.ts",
  });
  expect(repo.calls.filter((call) => call.command === "pnpm")).toEqual([]);
  expect(repo.files.has("src/seeded.ts")).toBe(false);
});

test("reports a seed that passes unexpectedly and exits non-zero", async () => {
  const repo = repository(passing);

  const outcome = await verifySeeds(registry, {}, repo.deps);

  expect(outcome.status).toBe(1);
  expect(outcome.stdout).toContain(
    "| Format | `{ status: 404 }` → `{status:404}` | none | 0 | `passed` |",
  );
  expect(outcome.stderr).toBe(
    [
      "Format passed unexpectedly: `pnpm format:check` did not catch it.",
      "Lint passed unexpectedly: `pnpm lint` did not catch it.",
    ].join("\n"),
  );
  expect(repo.porcelain()).toBe("");
});

test("reports a seed that fails a different step than its own", async () => {
  const repo = repository((files) =>
    files.has("src/seeded.ts")
      ? {
          status: 1,
          output: `$ ${verify}\n$ prettier --check .\n[warn] src/seeded.ts\n`,
        }
      : verifyOutput(files),
  );

  const outcome = await verifySeeds(registry, {}, repo.deps);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toBe(
    "Lint failed `pnpm format:check` instead of `pnpm lint`.",
  );
});

test("reports a seed whose step fails without the seed's error line", async () => {
  const repo = repository((files) =>
    files.has("src/seeded.ts")
      ? {
          status: 1,
          output: `$ ${verify}\n$ eslint --max-warnings=0 .\nOops! Something went wrong!\n`,
        }
      : verifyOutput(files),
  );

  const outcome = await verifySeeds(registry, {}, repo.deps);

  expect(outcome.status).toBe(1);
  expect(outcome.stdout).toContain("| 1 | `no expected error line` |");
  expect(outcome.stderr).toBe(
    "Lint failed `pnpm lint` without its expected error line /no-unused-vars/.",
  );
});

test("attributes a failure before any step banner to the first step", async () => {
  const install: StepSeeds = {
    step: "pnpm install --frozen-lockfile",
    seeds: [
      {
        name: "Lockfile drift",
        change: "drift",
        edits: [{ file: "src/index.ts", find: "404", replace: "405" }],
        fails: /frozen installation/,
      },
    ],
  };
  const repo = repository(() => ({
    status: 1,
    output: `$ ${verify}\n[ERROR] Cannot proceed with the frozen installation.\n`,
  }));

  const outcome = await verifySeeds([install], {}, repo.deps);

  expect(outcome.stdout).toContain(
    "| Lockfile drift | drift | `pnpm install --frozen-lockfile` | 1 | `[ERROR] Cannot proceed with the frozen installation.` |",
  );
  expect(outcome.status).toBe(0);
});

test("passes a control seed only when verify passes", async () => {
  const control: StepSeeds = {
    step: "pnpm lint",
    seeds: [
      {
        name: "Control",
        change: "a used helper",
        edits: [{ file: "src/seeded.ts", create: "export {};\n" }],
      },
    ],
  };

  const passed = await verifySeeds([control], {}, repository(passing).deps);
  const caught = await verifySeeds(
    [control],
    {},
    repository(verifyOutput).deps,
  );

  expect(passed.status).toBe(0);
  expect(passed.stdout).toContain(
    "| Control | a used helper | none | 0 | `passed` |",
  );
  expect(caught).toMatchObject({
    status: 1,
    stderr: "Control is a control that must pass, but `pnpm lint` failed.",
  });
});

test("with --step runs only that step's seeds, with the exact step command", async () => {
  const repo = repository(() => ({
    status: 1,
    output:
      "$ eslint --max-warnings=0 .\n  1:7  error  unused  no-unused-vars\n",
  }));

  const outcome = await verifySeeds(registry, { step: "lint" }, repo.deps);

  expect(outcome.status).toBe(0);
  expect(
    repo.calls
      .filter((call) => call.command === "pnpm")
      .map((call) => call.line),
  ).toEqual(["pnpm lint"]);
});

const builtStep: StepSeeds[] = [
  {
    step: "pnpm lint",
    needsBuild: true,
    seeds: registry.flatMap(({ step, seeds }) =>
      step === "pnpm lint" ? seeds : [],
    ),
  },
];

test("with --step builds each seed before a step that reads the build, then rebuilds the clean tree", async () => {
  const built: boolean[] = [];
  const repo = repository((files, line) => {
    if (line === "pnpm build") {
      built.push(files.has("src/seeded.ts"));
      return { status: 0, output: "" };
    }
    return verifyOutput(files);
  });

  const outcome = await verifySeeds(builtStep, { step: "lint" }, repo.deps);

  expect(outcome.status).toBe(0);
  expect(
    repo.calls
      .filter((call) => call.command === "pnpm")
      .map((call) => call.line),
  ).toEqual(["pnpm build", "pnpm lint", "pnpm build"]);
  expect(built).toEqual([true, false]);
});

test("with --step reports a seed whose build fails and does not run its step", async () => {
  const repo = repository((files, line) =>
    line === "pnpm build" && files.has("src/seeded.ts")
      ? { status: 2, output: "error during build" }
      : { status: 0, output: "" },
  );

  const outcome = await verifySeeds(builtStep, { step: "lint" }, repo.deps);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toBe(
    "Lint failed `pnpm build` instead of `pnpm lint`.",
  );
  expect(repo.calls.map((call) => call.line)).not.toContain("pnpm lint");
});

test("without --step leaves the build to pnpm verify", async () => {
  const repo = repository(verifyOutput);

  await verifySeeds(builtStep, {}, repo.deps);

  expect(
    repo.calls
      .filter((call) => call.command === "pnpm")
      .map((call) => call.line),
  ).toEqual(["pnpm verify"]);
});

test("refuses a --step that is not a verify step", async () => {
  const repo = repository(verifyOutput);

  const outcome = await verifySeeds(registry, { step: "deploy" }, repo.deps);

  expect(outcome).toEqual({
    status: 1,
    stderr:
      "`deploy` is not a pnpm verify step. Steps: pnpm install --frozen-lockfile, pnpm format:check, pnpm lint.",
  });
});

test("refuses seeds registered for a step pnpm verify does not run", async () => {
  const repo = repository(verifyOutput);

  const outcome = await verifySeeds(
    [{ step: "pnpm boundaries", seeds: [] }],
    {},
    repo.deps,
  );

  expect(outcome).toEqual({
    status: 1,
    stderr:
      "Seeds are registered for `pnpm boundaries`, which is not a pnpm verify step. Steps: pnpm install --frozen-lockfile, pnpm format:check, pnpm lint.",
  });
});

test("restores the tree and stops when a seed no longer applies", async () => {
  const stale: StepSeeds = {
    step: "pnpm lint",
    seeds: [
      {
        name: "Stale",
        change: "two edits, the second stale",
        edits: [
          { file: "src/seeded.ts", create: "const seeded = 1;\n" },
          { file: "src/index.ts", find: "no such text", replace: "" },
        ],
        fails: /no-unused-vars/,
      },
    ],
  };
  const repo = repository(verifyOutput);

  const outcome = await verifySeeds([stale], {}, repo.deps);

  expect(outcome).toEqual({
    status: 1,
    stderr:
      "src/index.ts must contain the seed's find text exactly once, found 0. Update the seed.",
  });
  expect(repo.porcelain()).toBe("");
});

test("exits non-zero when the tree is not clean after a seed", async () => {
  const repo = repository((files) => {
    files.set("pnpm-lock.yaml", "rewritten\n");
    return verifyOutput(files);
  });

  const outcome = await verifySeeds(registry, {}, repo.deps);

  expect(outcome.status).toBe(1);
  expect(outcome.stderr).toBe(
    "The working tree is not clean after Format; restore it by hand:\n?? pnpm-lock.yaml",
  );
  expect(repo.calls.filter((call) => call.command === "pnpm")).toHaveLength(1);
});

test("on interrupt restores the tree, runs no further seed and exits 130", async () => {
  const controller = new AbortController();
  const repo = repository((files) => {
    controller.abort();
    return { status: 130, output: verifyOutput(files).output };
  });

  const outcome = await verifySeeds(
    registry,
    {},
    {
      ...repo.deps,
      signal: controller.signal,
    },
  );

  expect(outcome.status).toBe(130);
  expect(outcome.stdout).toBe(
    [
      "| Seed | Change | Failing step | Exit | Observed |",
      "| --- | --- | --- | --- | --- |",
      "",
      "Interrupted during Format. The working tree is clean.",
    ].join("\n"),
  );
  expect(outcome.stderr).toBeUndefined();
  expect(repo.porcelain()).toBe("");
  expect(repo.calls.filter((call) => call.command === "pnpm")).toHaveLength(1);
});

test("with --step accepts a step named by its first word, such as install", async () => {
  const repo = repository(() => ({
    status: 1,
    output: "frozen installation\n",
  }));
  const install: StepSeeds = {
    step: "pnpm install --frozen-lockfile",
    seeds: [
      {
        name: "Drift",
        change: "drift",
        edits: [{ file: "src/index.ts", find: "404", replace: "405" }],
        fails: /frozen installation/,
      },
    ],
  };

  const outcome = await verifySeeds([install], { step: "install" }, repo.deps);

  expect(outcome.status).toBe(0);
  expect(
    repo.calls
      .filter((call) => call.command === "pnpm")
      .map((call) => call.line),
  ).toEqual(["pnpm install --frozen-lockfile"]);
});

test("shows the repository root as . in observed lines", async () => {
  const repo = repository(() => ({
    status: 1,
    output:
      "$ eslint --max-warnings=0 .\n/Users/someone/repo/src/seeded.ts:1:7 no-unused-vars\n",
  }));

  const outcome = await verifySeeds(
    registry.slice(1),
    {},
    {
      ...repo.deps,
      root: "/Users/someone/repo",
    },
  );

  expect(outcome.stdout).toContain("| `./src/seeded.ts:1:7 no-unused-vars` |");
});

test("registers seeds for every step of the repository's pnpm verify", () => {
  const { scripts } = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ) as { scripts: { verify: string } };

  expect(seeded.map(({ step }) => step)).toEqual(scripts.verify.split(" && "));
});

const repositoryFile = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("every registered seed applies to the working tree", () => {
  expect(
    staleSeeds(seeded, repositoryFile, process.env[appliedSeedVariable]),
  ).toEqual([]);
});

const twoFinds: StepSeeds[] = [
  {
    step: "pnpm lint",
    seeds: [
      {
        name: "First",
        change: "a",
        edits: [{ file: "src/a.ts", find: "one", replace: "" }],
      },
      {
        name: "Second",
        change: "b",
        edits: [
          { file: "src/new.ts", create: "export {};\n" },
          { file: "src/b.ts", find: "two", replace: "" },
        ],
      },
    ],
  },
];

test("names the seed and file when find text does not occur exactly once", () => {
  const read = (path: string) =>
    path === "src/a.ts" ? "no match" : "two and two";

  expect(staleSeeds(twoFinds, read)).toEqual([
    "First: src/a.ts must contain the seed's find text exactly once, found 0. Update the seed.",
    "Second: src/b.ts must contain the seed's find text exactly once, found 2. Update the seed.",
  ]);
});

test("exempts only the seed that verify:seeds is applying", async () => {
  const repo = repository(verifyOutput);
  await verifySeeds(registry, {}, repo.deps);
  const read = () => "no match";

  expect(
    repo.calls
      .filter((call) => call.command === "pnpm")
      .map((call) => call.env),
  ).toEqual([
    { [appliedSeedVariable]: "Format" },
    { [appliedSeedVariable]: "Lint" },
  ]);
  expect(staleSeeds(twoFinds, read, "First")).toEqual([
    expect.stringMatching(/^Second: src\/b\.ts /),
  ]);
  expect(staleSeeds(twoFinds, read, undefined)).toHaveLength(2);
});

test("registers each seed under a unique name", () => {
  const names = seeded.flatMap(({ seeds }) => seeds.map(({ name }) => name));

  expect(names).toEqual([...new Set(names)]);
});

test("no registered seed finds text in a file that Markdown mode allows", () => {
  const found = seeded.flatMap(({ seeds }) =>
    seeds.flatMap(({ name, edits }) =>
      edits.flatMap((edit) => ("find" in edit ? [{ name, ...edit }] : [])),
    ),
  );
  const markdownOnly = found.filter(
    ({ file }) =>
      classifyDiff(`:100644 100644 a1 b2 M\0${file}\0`).mode === "markdown",
  );

  expect(markdownOnly.map(({ name, file }) => `${name}: ${file}`)).toEqual([]);
});
