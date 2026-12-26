import { readFileSync, realpathSync } from "node:fs";
import { join, posix } from "node:path";
import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { type Markdown, readMarkdown } from "./lib/markdown.ts";
import { commandRunner, type Runner } from "./lib/runner.ts";

export const usage = `Usage: pnpm links:check

Checks the relative links in the Markdown files under docs/, .agents/ and designs/ and at the repository
root, and fails naming the source file, line and link of each one that is broken:

- a link to a path that is not in the repository: a file git does not ignore, tracked or new, or
  a directory holding one. Paths are compared case-sensitively, and one starting with / is read
  from the repository root, as GitHub does
- a link to a heading, #heading or file.md#heading, that the Markdown file does not have. Anchors
  are GitHub's: lowercased text without punctuation, spaces as hyphens, -1, -2 for repeats

It reads inline links, images and reference definitions. It ignores code fences, code spans, HTML
comments, links with a URL scheme or host, and {{placeholder}} targets. It does not read HTML
<a> or <img> tags, and it makes no network request.

A failing link is fixed by changing its target. It runs in \`pnpm verify\` and in the CI
\`Markdown checks\` job.`;

const checked = /^(?:(?:docs|\.agents|designs)\/.+|[^/]+)\.md$/;
const external = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

function list(runner: Runner, ...args: string[]) {
  return runner
    .text("git", ["ls-files", "-z", ...args])
    .split("\0")
    .filter((path) => path !== "");
}

function repositoryPaths(runner: Runner) {
  const deleted = new Set(list(runner, "--deleted"));
  const files = new Set(
    list(runner, "--cached", "--others", "--exclude-standard").filter(
      (path) => !deleted.has(path),
    ),
  );
  const directories = new Set(["."]);
  for (const file of files) {
    let directory = posix.dirname(file);
    while (!directories.has(directory)) {
      directories.add(directory);
      directory = posix.dirname(directory);
    }
  }
  return { files, directories };
}

function decoded(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function resolved(source: string, path: string) {
  if (path === "") return source;
  return path.startsWith("/")
    ? posix.join(".", path)
    : posix.join(posix.dirname(source), path);
}

export function linksCheck({
  root = realpathSync(new URL("..", import.meta.url)),
}: { root?: string } = {}): Outcome {
  try {
    const { files, directories } = repositoryPaths(commandRunner(root));
    const documents = new Map<string, Markdown>();
    const read = (path: string) => {
      const document =
        documents.get(path) ??
        readMarkdown(readFileSync(join(root, path), "utf8"));
      documents.set(path, document);
      return document;
    };

    const problem = (source: string, target: string) => {
      const [, path = "", fragment = ""] =
        /^([^?#]*)(?:\?[^#]*)?(?:#(.*))?$/s.exec(target) ?? [];
      const file = resolved(source, decoded(path));
      const directory = directories.has(file.replace(/\/$/, ""));
      if (!files.has(file) && !directory)
        return `no such file or directory: ${file}`;
      const page = directory ? posix.join(file, "README.md") : file;
      if (fragment === "" || !page.endsWith(".md")) return undefined;
      const anchor = decoded(fragment);
      return files.has(page) && read(page).anchors.has(anchor)
        ? undefined
        : `no heading #${anchor} in ${page}`;
    };

    const sources = [...files].filter((path) => checked.test(path)).sort();
    const problems: string[] = [];
    let count = 0;
    for (const source of sources) {
      for (const { line, target } of read(source).links) {
        if (external.test(target)) continue;
        count += 1;
        const reason = problem(source, target);
        if (reason !== undefined)
          problems.push(`  ${source}:${String(line)} ${target}: ${reason}`);
      }
    }
    if (problems.length) {
      return {
        status: 1,
        stderr: [
          "Relative Markdown links are broken:",
          ...problems,
          "Point each link at a path in the repository and a heading GitHub renders there.",
        ].join("\n"),
      };
    }
    return {
      status: 0,
      stdout: `Every relative link resolves: ${String(count)} links in ${String(sources.length)} Markdown files.`,
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    parseArgs({ args, options: {} });
    return linksCheck();
  });
}
