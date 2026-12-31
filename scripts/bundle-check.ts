import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";

export const usage = `Usage: pnpm bundle:check [--worker <dir>] [--web <dir>]

Checks the built API Worker for health-domain code: it fails, naming each module, when any
module from packages/domain/, apps/web/src/local/ or apps/web/src/backup/ put bytes into the
bundle, however it was imported. It reads the esbuild metadata the Worker build writes to
<dir>/dist/bundle-meta.json with --metafile, so it runs after \`pnpm build\` in \`pnpm verify\`.

It also checks the built web app and service worker for test prediction policies: it fails, naming
each output file, when a script or page in <dir>/dist contains the \`test-policy-\` prefix, which
the PolicyId type requires of every policy ID that does not ship.

  --worker <dir>   the Worker folder whose build to check (default: apps/api)
  --web <dir>      the web app folder whose build to check (default: apps/web)`;

const root = realpathSync(new URL("..", import.meta.url));

const healthDomain = [
  "packages/domain/",
  "apps/web/src/local/",
  "apps/web/src/backup/",
];

interface Metafile {
  outputs?: Record<
    string,
    { bytes?: number; inputs?: Record<string, { bytesInOutput?: number }> }
  >;
}

function bundledModules(meta: Metafile, base: string) {
  const modules = new Map<string, number>();
  for (const [output, { bytes, inputs = {} }] of Object.entries(
    meta.outputs ?? {},
  )) {
    if (output.endsWith(".map")) continue;
    const file = resolve(base, output);
    if (!existsSync(file) || statSync(file).size !== bytes) {
      throw new Error(
        `The bundle metadata is stale: ${relative(root, file)} does not match it. Build the Worker with wrangler's --metafile flag.`,
      );
    }
    for (const [input, { bytesInOutput = 0 }] of Object.entries(inputs)) {
      if (bytesInOutput === 0) continue;
      const path = isAbsolute(input) ? input : resolve(base, input);
      modules.set(path, (modules.get(path) ?? 0) + bytesInOutput);
    }
  }
  return modules;
}

export function bundleCheck({
  worker = join(root, "apps/api"),
}: {
  worker?: string;
}): Outcome {
  try {
    const base = realpathSync(worker);
    const metafile = join(base, "dist/bundle-meta.json");
    if (!existsSync(metafile)) {
      return {
        status: 1,
        stderr: `${relative(root, metafile) || metafile} is missing. Build the Worker first (pnpm build), with wrangler's --metafile flag.`,
      };
    }
    const modules = bundledModules(
      JSON.parse(readFileSync(metafile, "utf8")) as Metafile,
      base,
    );
    if (modules.size === 0) {
      return {
        status: 1,
        stderr: `${metafile} names no module in the Worker bundle. Build the Worker with wrangler's --metafile flag.`,
      };
    }
    const found = [...modules].flatMap(([path, bytes]) => {
      const inRepo = relative(root, path).split(sep).join("/");
      return healthDomain.some((folder) => inRepo.startsWith(folder))
        ? [`  ${inRepo} (${String(bytes)} bytes)`]
        : [];
    });
    if (found.length) {
      return {
        status: 1,
        stderr: [
          "The Worker bundle contains health-domain code:",
          ...found,
          "The API Worker imports contracts only, never domain, local or backup code.",
        ].join("\n"),
      };
    }
    return {
      status: 0,
      stdout: `The Worker bundle contains no health-domain code (${String(modules.size)} module${modules.size === 1 ? "" : "s"}).`,
    };
  } catch (error) {
    return failed(error);
  }
}

const testPolicyPrefix = "test-policy-";

export function webBundleCheck({
  web = join(root, "apps/web"),
}: {
  web?: string;
}): Outcome {
  try {
    const dist = join(web, "dist");
    const files = existsSync(dist)
      ? readdirSync(dist, { recursive: true, encoding: "utf8" })
          .map((path) => path.split(sep).join("/"))
          .filter((path) => /\.(js|mjs|html)$/.test(path))
          .sort()
      : [];
    if (
      !files.includes("service-worker.js") ||
      !files.some((path) => /^assets\/.*\.js$/.test(path))
    ) {
      return {
        status: 1,
        stderr: `${dist} has no built web app and service worker. Build them first (pnpm build).`,
      };
    }
    const found = files.filter((path) =>
      readFileSync(join(dist, path), "utf8").includes(testPolicyPrefix),
    );
    if (found.length) {
      return {
        status: 1,
        stderr: [
          "The web build contains a test prediction policy:",
          ...found.map((path) => `  ${path}`),
          "Shipped code uses shippedPolicies from @bloom/domain, never a policy from test-support/.",
        ].join("\n"),
      };
    }
    return {
      status: 0,
      stdout: `The web app and service worker contain no test prediction policy (${String(files.length)} files).`,
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const { values } = parseArgs({
      args,
      options: { worker: { type: "string" }, web: { type: "string" } },
    });
    const outcomes = [
      bundleCheck(values.worker === undefined ? {} : { worker: values.worker }),
      webBundleCheck(values.web === undefined ? {} : { web: values.web }),
    ];
    const lines = (stream: "stdout" | "stderr") =>
      outcomes.flatMap((outcome) => outcome[stream] ?? []).join("\n");
    return {
      status: Math.max(...outcomes.map(({ status }) => status)),
      stdout: lines("stdout"),
      stderr: lines("stderr"),
    };
  });
}
