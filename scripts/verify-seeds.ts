import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";
import type { Seed, StepSeeds } from "./lib/seeds.ts";
import { registry } from "./seeds/index.ts";

const usage = `Usage: pnpm verify:seeds [--step <step>]

Proves that each \`pnpm verify\` step fails on a seeded violation. Refuses a dirty working tree.
For each registered seed it applies the change, runs \`pnpm verify\`, checks that the seed's step
fails with a nonzero exit and its expected error line, restores the tree and checks it is clean.
Prints a Markdown results table. Exits non-zero if a seed passes unexpectedly, fails another
step or without its error line, or the tree is not clean afterwards. Restores the tree on
interrupt.

  --step <step>   run only that step's seeds, with the exact step command instead of
                  \`pnpm verify\`: a step of the verify script, such as \`lint\` or \`pnpm lint\`.
                  A step that reads the build, such as \`bundle:check\`, gets \`pnpm build\` first
                  for each seed and once more on the restored tree

Seeds are registered per step in scripts/seeds/. It is an evidence tool, not part of
\`pnpm verify\`, but \`pnpm test\` fails when a registered seed no longer applies to the working
tree. Each run names its seed in BLOOM_APPLIED_SEED, which exempts that seed from the check.`;

export const appliedSeedVariable = "BLOOM_APPLIED_SEED";

interface Files {
  read(path: string): string;
  write(path: string, text: string): void;
}

interface Deps {
  runner: Runner;
  files: Files;
  signal?: AbortSignal;
  root?: string;
}

interface Row {
  seed: Seed;
  step: string | undefined;
  status: number;
  observed: string;
  problem?: string;
}

// eslint-disable-next-line no-control-regex -- ANSI color codes start with the ESC control character.
const ANSI_COLOR = /\u001b\[[0-9;]*m/g;

const buildStep = "pnpm build";

const cell = (line: string, root?: string) =>
  (root ? line.replaceAll(root, ".") : line)
    .replace(ANSI_COLOR, "")
    .replace(/[`|]/g, "'")
    .trim()
    .slice(0, 200);

function verifySteps(files: Files) {
  const { scripts = {} } = JSON.parse(files.read("package.json")) as {
    scripts?: Record<string, string>;
  };
  const verify = scripts.verify;
  if (verify === undefined)
    throw new Error("package.json has no verify script.");
  return verify.split(" && ").map((step) => {
    const script = /^pnpm (\S+)$/.exec(step)?.[1];
    const body = script === undefined ? undefined : scripts[script];
    return { step, banner: body === undefined ? undefined : `$ ${body}` };
  });
}

function failingStep(
  steps: ReturnType<typeof verifySteps>,
  lines: readonly string[],
) {
  let found = steps[0]?.step;
  let at = -1;
  for (const { step, banner } of steps) {
    const index = banner === undefined ? -1 : lines.lastIndexOf(banner);
    if (index > at) [found, at] = [step, index];
  }
  return found;
}

function porcelain(runner: Runner) {
  return runner.text("git", ["status", "--porcelain"]).trimEnd();
}

function apply(seed: Seed, files: Files) {
  for (const edit of seed.edits) {
    if ("create" in edit) {
      files.write(edit.file, edit.create);
      continue;
    }
    const text = files.read(edit.file);
    if ("append" in edit) {
      files.write(edit.file, text + edit.append);
      continue;
    }
    const parts = text.split(edit.find);
    if (parts.length !== 2) {
      throw new Error(
        `${edit.file} must contain the seed's find text exactly once, found ${String(parts.length - 1)}. Update the seed.`,
      );
    }
    files.write(edit.file, parts.join(edit.replace));
  }
}

export function staleSeeds(
  registry: readonly StepSeeds[],
  read: Files["read"],
  applied?: string,
) {
  const problems: string[] = [];
  for (const seed of registry.flatMap(({ seeds }) => seeds)) {
    if (seed.name === applied) continue;
    const edited = new Map<string, string>();
    try {
      apply(seed, {
        read: (path) => edited.get(path) ?? read(path),
        write: (path, text) => {
          edited.set(path, text);
        },
      });
    } catch (error) {
      problems.push(
        `${seed.name}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  return problems;
}

function restore(seed: Seed, runner: Runner) {
  runner.text("git", [
    "restore",
    "--source=HEAD",
    "--staged",
    "--worktree",
    "--",
    ":/",
  ]);
  const created = seed.edits.flatMap((edit) =>
    "create" in edit ? [edit.file] : [],
  );
  if (created.length) runner.text("git", ["clean", "-f", "--", ...created]);
}

async function runSeed(
  seed: Seed,
  expected: string,
  command: readonly string[],
  steps: ReturnType<typeof verifySteps>,
  deps: Deps,
  buildFirst: boolean,
): Promise<Row | undefined> {
  apply(seed, deps.files);
  if (buildFirst) {
    const build = await deps.runner.run("pnpm", ["build"], deps.signal);
    if (deps.signal?.aborted) return undefined;
    if (build.status !== 0) {
      return {
        seed,
        step: buildStep,
        status: build.status,
        observed: "build failed",
        problem: `${seed.name} failed \`${buildStep}\` instead of \`${expected}\`.`,
      };
    }
  }
  const { status, output } = await deps.runner.run(
    "pnpm",
    command,
    deps.signal,
    { [appliedSeedVariable]: seed.name },
  );
  if (deps.signal?.aborted) return undefined;
  const lines = output.split(/\r?\n/);
  if (!seed.fails) {
    const step = status === 0 ? undefined : failingStep(steps, lines);
    return step === undefined && status === 0
      ? { seed, step, status, observed: "passed" }
      : {
          seed,
          step,
          status,
          observed: "failed",
          problem: `${seed.name} is a control that must pass, but \`${step ?? "verify"}\` failed.`,
        };
  }
  if (status === 0) {
    return {
      seed,
      step: undefined,
      status,
      observed: "passed",
      problem: `${seed.name} passed unexpectedly: \`${expected}\` did not catch it.`,
    };
  }
  const step = failingStep(steps, lines);
  const pattern = seed.fails;
  const line = lines.find((text) => pattern.test(cell(text, deps.root)));
  const observed =
    line === undefined ? "no expected error line" : cell(line, deps.root);
  if (step !== expected) {
    return {
      seed,
      step,
      status,
      observed,
      problem: `${seed.name} failed \`${step ?? "an unknown step"}\` instead of \`${expected}\`.`,
    };
  }
  if (line === undefined) {
    return {
      seed,
      step,
      status,
      observed,
      problem: `${seed.name} failed \`${expected}\` without its expected error line ${String(pattern)}.`,
    };
  }
  return { seed, step, status, observed };
}

function table(rows: readonly Row[]) {
  return [
    "| Seed | Change | Failing step | Exit | Observed |",
    "| --- | --- | --- | --- | --- |",
    ...rows.map(
      ({ seed, step, status, observed }) =>
        `| ${seed.name} | ${seed.change} | ${step === undefined ? "none" : `\`${step}\``} | ${String(status)} | \`${observed}\` |`,
    ),
  ];
}

export async function verifySeeds(
  registry: readonly StepSeeds[],
  options: { step?: string },
  deps: Deps,
): Promise<Outcome> {
  try {
    const dirty = porcelain(deps.runner);
    if (dirty) {
      return {
        status: 1,
        stderr: `The working tree is not clean. Commit or stash these changes first:\n${dirty}`,
      };
    }
    const steps = verifySteps(deps.files);
    const known = steps.map(({ step }) => step);
    for (const { step } of registry) {
      if (!known.includes(step)) {
        return {
          status: 1,
          stderr: `Seeds are registered for \`${step}\`, which is not a pnpm verify step. Steps: ${known.join(", ")}.`,
        };
      }
    }
    const { step: wanted } = options;
    const only =
      wanted === undefined
        ? undefined
        : known.find(
            (step) =>
              step === wanted ||
              step === `pnpm ${wanted}` ||
              step.split(" ")[1] === wanted,
          );
    if (options.step !== undefined && only === undefined) {
      return {
        status: 1,
        stderr: `\`${options.step}\` is not a pnpm verify step. Steps: ${known.join(", ")}.`,
      };
    }
    const command = only === undefined ? ["verify"] : only.split(" ").slice(1);

    const rows: Row[] = [];
    let interrupted: Seed | undefined;
    let rebuild = false;
    for (const { step, seeds, needsBuild = false } of registry) {
      if (only !== undefined && step !== only) continue;
      for (const seed of seeds) {
        if (deps.signal?.aborted) break;
        try {
          const buildFirst = only !== undefined && needsBuild;
          rebuild ||= buildFirst;
          const row = await runSeed(
            seed,
            step,
            command,
            steps,
            deps,
            buildFirst,
          );
          if (row) rows.push(row);
          else interrupted = seed;
        } finally {
          restore(seed, deps.runner);
        }
        const left = porcelain(deps.runner);
        if (left) {
          return {
            status: 1,
            stdout: table(rows).join("\n"),
            stderr: `The working tree is not clean after ${seed.name}; restore it by hand:\n${left}`,
          };
        }
      }
    }

    const problems = rows.flatMap(({ problem }) =>
      problem === undefined ? [] : [problem],
    );
    if (rebuild && !deps.signal?.aborted) {
      const { status } = await deps.runner.run("pnpm", ["build"], deps.signal);
      if (status !== 0)
        problems.push(
          `\`${buildStep}\` failed on the restored tree, so the build is stale.`,
        );
    }
    const summary = deps.signal?.aborted
      ? `Interrupted${interrupted ? ` during ${interrupted.name}` : ""}. The working tree is clean.`
      : `${String(rows.filter(({ problem }) => problem === undefined).length)} of ${String(rows.length)} seeds behaved as expected. The working tree is clean.`;
    return {
      status: deps.signal?.aborted ? 130 : problems.length ? 1 : 0,
      stdout: [...table(rows), "", summary].join("\n"),
      ...(problems.length ? { stderr: problems.join("\n") } : {}),
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const { values } = parseArgs({
      args,
      options: { step: { type: "string" } },
    });
    const controller = new AbortController();
    const interrupt = () => {
      controller.abort();
    };
    process.once("SIGINT", interrupt).once("SIGTERM", interrupt);
    return verifySeeds(
      registry,
      values.step === undefined ? {} : { step: values.step },
      {
        runner: systemRunner,
        signal: controller.signal,
        root: process.cwd(),
        files: {
          read: (path) => readFileSync(path, "utf8"),
          write: (path, text) => {
            mkdirSync(dirname(path), { recursive: true });
            writeFileSync(path, text);
          },
        },
      },
    );
  });
}
