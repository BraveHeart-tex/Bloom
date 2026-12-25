import { globSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";

export const usage = `Usage: pnpm outbound:check [--inventory]

Checks the outbound inventory in outbound.json, one allowlist per runtime (browser, service
worker, Worker, CI), and fails naming each problem:

- a reference outside its runtime's allowlist: an http, https, ws or wss scheme followed by a
  host, or a quoted protocol-relative host, in a file the runtime's globs match. The reference
  is the scheme and host with any port, compared exactly with a listed reference; a host built
  from a variable, such as a shell $domain or a template \${host}, is compared as written. A
  shared package matched by several runtimes needs the destination in each
- a listed reference that no file of its runtime contains
- an apps/ or packages/ source file that no runtime's globs match

A URL assembled from parts at runtime is not found; each runtime's notScanned entries record
what the check cannot see. Add a destination only in the ticket that needs it, with the exact
destination verified (ADR 0004). It runs in \`pnpm verify\`.

  --inventory   print the inventory as Markdown, one table per runtime, instead of checking`;

const runtimeNames = ["browser", "service worker", "Worker", "CI"] as const;

interface Destination {
  reference: string;
  purpose: string;
  ticket: string;
  resolves?: string[];
}

interface Runtime {
  runtime: string;
  files: string[];
  except: string[];
  destinations: Destination[];
  notScanned: string[];
}

interface Allowlist {
  exclude: string[];
  runtimes: Runtime[];
}

const sourceFiles = "{apps,packages}/**/*.{ts,tsx,js,mjs,cjs,html}";

const scheme = String.raw`\b(?:https?|wss?):\/\/[^\s/"'\x60?#)\\<>]+`;
const relative = String.raw`(?<=["'\x60])\/\/[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}(?::\d+)?`;
const reference = new RegExp(`${scheme}|${relative}`, "g");

function load(root: string): Allowlist {
  const allowlist = JSON.parse(
    readFileSync(join(root, "outbound.json"), "utf8"),
  ) as Allowlist;
  const names = allowlist.runtimes.map(({ runtime }) => runtime);
  if (names.join("\n") !== runtimeNames.join("\n")) {
    throw new Error(
      `outbound.json must list the runtimes ${runtimeNames.join(", ")} in that order.`,
    );
  }
  return allowlist;
}

function matched(root: string, patterns: string[], exclude: string[]) {
  return globSync(patterns, { cwd: root, exclude })
    .filter((path) => statSync(join(root, path)).isFile())
    .sort();
}

function references(text: string) {
  const found: { line: number; reference: string }[] = [];
  for (const match of text.matchAll(reference)) {
    const line = text.slice(0, match.index).split("\n").length;
    found.push({ line, reference: match[0] });
  }
  return found;
}

function check(root: string, allowlist: Allowlist): Outcome {
  const problems: string[] = [];
  const counts: string[] = [];
  const covered = new Set<string>();
  for (const runtime of allowlist.runtimes) {
    const listed = new Set(runtime.destinations.map((d) => d.reference));
    const used = new Set<string>();
    let count = 0;
    const paths = matched(root, runtime.files, [
      ...allowlist.exclude,
      ...runtime.except,
    ]);
    for (const path of paths) {
      covered.add(path);
      for (const found of references(readFileSync(join(root, path), "utf8"))) {
        count += 1;
        used.add(found.reference);
        if (!listed.has(found.reference)) {
          problems.push(
            `  ${runtime.runtime}: ${path}:${String(found.line)} ${found.reference}`,
          );
        }
      }
    }
    for (const listedReference of listed) {
      if (!used.has(listedReference)) {
        problems.push(
          `  ${runtime.runtime}: ${listedReference} is listed but no ${runtime.runtime} file references it`,
        );
      }
    }
    counts.push(`${runtime.runtime} ${String(count)}`);
  }
  for (const path of matched(root, [sourceFiles], allowlist.exclude)) {
    if (!covered.has(path)) problems.push(`  ${path} belongs to no runtime`);
  }
  if (problems.length) {
    return {
      status: 1,
      stderr: [
        "Outbound references break the runtime allowlists in outbound.json:",
        ...problems,
        "Add a destination to its runtime's allowlist only in the ticket that needs it, with the exact destination verified (ADR 0004).",
      ].join("\n"),
    };
  }
  return {
    status: 0,
    stdout: `Every outbound reference is in its runtime's allowlist (outbound.json): ${counts.join(", ")}.`,
  };
}

const code = (value: string) => `\`${value}\``;

function inventory(allowlist: Allowlist): Outcome {
  const sections = allowlist.runtimes.map(
    ({ runtime, destinations, notScanned }) => {
      const lines = [`### ${runtime}`, ""];
      if (destinations.length === 0) lines.push("No destinations.");
      else {
        lines.push(
          "| Reference | Resolves to | Purpose | Ticket |",
          "| --- | --- | --- | --- |",
          ...destinations.map(
            (d) =>
              `| ${code(d.reference)} | ${(d.resolves ?? [d.reference]).map(code).join(", ")} | ${d.purpose} | ${d.ticket} |`,
          ),
        );
      }
      if (notScanned.length) {
        lines.push(
          "",
          "Not scanned:",
          "",
          ...notScanned.map((item) => `- ${item}`),
        );
      }
      return lines.join("\n");
    },
  );
  return { status: 0, stdout: sections.join("\n\n") };
}

export function outboundCheck({
  root = realpathSync(new URL("..", import.meta.url)),
  inventory: printInventory = false,
}: { root?: string; inventory?: boolean } = {}): Outcome {
  try {
    const allowlist = load(root);
    return printInventory ? inventory(allowlist) : check(root, allowlist);
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const { values } = parseArgs({
      args,
      options: { inventory: { type: "boolean" } },
    });
    return outboundCheck({ inventory: values.inventory ?? false });
  });
}
