import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";

export const usage = `Usage: pnpm types:check [--worker <dir>]

Checks that <dir>/worker-configuration.d.ts is exactly what \`wrangler types --include-runtime=false\`
generates from the Worker's wrangler.jsonc now: it fails, naming the first differing line, when a
binding changed without regenerating the file or the file was edited by hand. It generates into a
scratch file beside the committed one and deletes it, so it leaves the tree as it found it.
Regenerate with \`pnpm types\`.

  --worker <dir>   the Worker folder to check (default: apps/api)`;

const root = realpathSync(new URL("..", import.meta.url));
const command = "wrangler types --include-runtime=false";
const generated = "worker-configuration.d.ts";
const wrangler = join(root, "apps/api/node_modules/.bin/wrangler");

function firstDifference(committed: string, fresh: string) {
  const left = committed.split("\n");
  const right = fresh.split("\n");
  const index = left.findIndex((line, i) => line !== right[i]);
  const at = index === -1 ? left.length : index;
  return {
    line: at + 1,
    committed: left[at] ?? "(end of file)",
    fresh: right[at] ?? "(end of file)",
  };
}

type Generate = (worker: string, file: string) => void;

const wranglerTypes: Generate = (worker, file) => {
  execFileSync(wrangler, [...command.split(" ").slice(1), file], {
    cwd: worker,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, WRANGLER_HIDE_BANNER: "true" },
  });
};

export function typesCheck({
  worker = join(root, "apps/api"),
  generate = wranglerTypes,
}: {
  worker?: string;
  generate?: Generate;
}): Outcome {
  try {
    const base = realpathSync(worker);
    const path = relative(root, join(base, generated)) || generated;
    const scratch = `.types-check-${String(process.pid)}.d.ts`;
    let fresh: string;
    try {
      generate(base, scratch);
      fresh = readFileSync(join(base, scratch), "utf8").replace(
        `\`${command} ${scratch}\``,
        `\`${command}\``,
      );
    } finally {
      rmSync(join(base, scratch), { force: true });
    }
    let committed: string;
    try {
      committed = readFileSync(join(base, generated), "utf8");
    } catch {
      return {
        status: 1,
        stderr: `${path} is missing. Generate it with \`pnpm types\` and commit it.`,
      };
    }
    if (committed === fresh) {
      return { status: 0, stdout: `${path} matches \`${command}\`.` };
    }
    const difference = firstDifference(committed, fresh);
    return {
      status: 1,
      stderr: [
        `${path} differs from \`${command}\` at line ${String(difference.line)}:`,
        `  committed: ${difference.committed}`,
        `  generated: ${difference.fresh}`,
        "Regenerate it with `pnpm types` and commit the result.",
      ].join("\n"),
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const { values } = parseArgs({
      args,
      options: { worker: { type: "string" } },
    });
    return typesCheck(
      values.worker === undefined ? {} : { worker: values.worker },
    );
  });
}
