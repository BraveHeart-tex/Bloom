import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { attributionLines } from "./lib/commit-message.ts";
import { evidenceRange } from "./lib/evidence.ts";
import { commandRunner, type Runner } from "./lib/runner.ts";
import { countTests } from "./lib/test-count.ts";
import { runTool } from "./lib/tool.ts";

const TITLE_LIMIT = 92;

export const usage = `Usage: pnpm commit:check <base> <head> [--body-file <path>] [--title <title>] [--event-file <path>]

Runs commitlint over every commit in <base>..<head> (merge commits excluded: their parents are
checked) and names each commit that breaks the commit convention in docs/agents/commits.md. CI
runs it on every push to main with the push's before and after SHAs, and on a pull request with
its base and head SHAs. --body-file also checks a pull request description, read from <path>:
it has no standalone attribution lines, and its "Removed tests:" list names, each with a reason,
every *.test.ts(x) or *.spec.ts(x) file that, since the merge base, the pull request deletes,
renames to a non-test path, or edits or renames so that it declares fewer tests. Each test() or
it() call with a title and a body counts once, modifiers included, so a test.each table is one test
(docs/agents/pr-description.md, under Removed tests). Its "Added tests:" list names, each with a tier and a
time in ms, s or min, every such file that the pull request adds, renames from a non-test path, or
edits or renames so that it declares more tests (docs/agents/testing.md, under Report new tests).
Its "Guardrail changes:" list names, in the same format as "Removed tests:", every guardrail file
the pull request adds, edits, deletes or renames since the merge base
(docs/agents/guardrails.md). It edits, renames or deletes no file that
apps/api/migrations/ had at the merge base: a deploy has applied it. A \`Head commit:\` line in its \`## Evidence\` section
names <head>, so a push without pnpm pr:evidence-head fails. --title also checks a pull request title, which
becomes the squash commit header: one line, at most ${String(TITLE_LIMIT)} characters (GitHub appends " (#<pr>)" and
commitlint allows 100), passing commitlint. --event-file reads the pull_request event payload at
<path> and passes without validating when it is Mergify's own merge queue draft: a draft opened by
the mergify[bot] Bot on a mergify/merge-queue/ branch of this repository. The draft is never
merged; main squash-merges the queued pull request, whose own Merge check validated the metadata.
Exits 1 when any commit, the description or the title fails.`;

const root = fileURLToPath(new URL("..", import.meta.url));

type Lint = (message: string) => Outcome;

const commitlint: Lint = (message) =>
  runTool("commitlint", [], { cwd: root, stdio: "pipe", input: message });

interface Options {
  cwd?: string;
  runner?: Runner;
  lint?: Lint;
  readFile?: (path: string) => string;
}

function parse(args: readonly string[]) {
  const positional: string[] = [];
  let bodyFile: string | undefined;
  let title: string | undefined;
  let eventFile: string | undefined;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === "--body-file") {
      bodyFile = args[++index];
      if (!bodyFile) throw new Error(`--body-file needs a path.\n\n${usage}`);
    } else if (arg === "--title") {
      title = args[++index];
      if (title === undefined)
        throw new Error(`--title needs the pull request title.\n\n${usage}`);
    } else if (arg === "--event-file") {
      eventFile = args[++index];
      if (!eventFile) throw new Error(`--event-file needs a path.\n\n${usage}`);
    } else if (arg?.startsWith("-")) {
      throw new Error(`Unknown option ${arg}.\n\n${usage}`);
    } else if (arg) positional.push(arg);
  }
  const [base, head, ...rest] = positional;
  if (!base || !head || rest.length) throw new Error(usage);
  return { base, head, bodyFile, title, eventFile };
}

function resolveCommit(runner: Runner, ref: string, name: string) {
  if (/^0+$/.test(ref))
    throw new Error(
      `${name} ${ref} is the null SHA: a push that creates a branch has no range. Pass the commit the range starts after.`,
    );
  try {
    return runner
      .text("git", [
        "rev-parse",
        "--verify",
        "--end-of-options",
        `${ref}^{commit}`,
      ])
      .trim();
  } catch {
    throw new Error(
      `${name} "${ref}" is not a commit here. Fetch it first, such as with a full-history checkout.`,
    );
  }
}

const indent = (text: string) =>
  text
    .trim()
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");

function titleProblem(title: string, lint: Lint) {
  if (!title.trim() || /[\r\n]/.test(title))
    return "The pull request title must be one commit header line.";
  if (title.length > TITLE_LIMIT)
    return `The pull request title has ${String(title.length)} characters; at most ${String(TITLE_LIMIT)} fit, because GitHub appends \` (#<pr>)\` to the squash commit header and commitlint allows 100.`;
  const result = lint(`${title}\n`);
  if (result.status === 0) return undefined;
  return `The pull request title fails the commit convention (docs/agents/commits.md). It becomes the squash commit header:\n${indent(`${result.stdout ?? ""}\n${result.stderr ?? ""}`)}`;
}

const testFile = /\.(?:test|spec)\.tsx?$/;

function changedTests(runner: Runner, base: string, head: string) {
  const fields = runner
    .text("git", [
      "diff",
      "--name-status",
      "-z",
      "-M",
      "--diff-filter=ADMRT",
      `${base}...${head}`,
    ])
    .split("\0");
  const removed: string[] = [];
  const added: string[] = [];
  const edited: { from: string; to: string }[] = [];
  for (let index = 0; index < fields.length;) {
    const status = fields[index++] ?? "";
    const from = fields[index++] ?? "";
    const to = status.startsWith("R") ? (fields[index++] ?? "") : from;
    if (status === "A" || !testFile.test(from)) {
      if (testFile.test(to)) added.push(to);
    } else if (status === "D" || !testFile.test(to)) removed.push(from);
    else if (status !== "R100") edited.push({ from, to });
  }
  if (!edited.length) return { removed, added, lowered: [], raised: [] };

  const mergeBase = runner.text("git", ["merge-base", base, head]).trim();
  const countAt = (commit: string, path: string) =>
    countTests(
      path,
      runner.text("git", ["cat-file", "blob", `${commit}:${path}`]),
    );
  const counted = edited.map(({ from, to }) => ({
    from,
    to,
    before: countAt(mergeBase, from),
    after: countAt(head, to),
  }));
  return {
    removed,
    added,
    lowered: counted.filter(({ before, after }) => after < before),
    raised: counted.filter(({ before, after }) => after > before),
  };
}

const declaration =
  /^[-*][ \t]+(`?)([^\s`:]+)\1(?:[ \t]*:[ \t]*|[ \t]+-[ \t]+)(\S.*)/;

export function declaredEntries(body: string, heading: string) {
  const lines = body.split(/\r\n|\n|\r/);
  const start = lines.findIndex((line) => line.trim() === heading);
  const declared = new Map<string, string>();
  if (start === -1) return declared;
  for (const line of lines.slice(start + 1)) {
    if (!line.trim()) {
      if (declared.size) break;
      continue;
    }
    const match = declaration.exec(line.trim());
    if (match?.[2]) declared.set(match[2], match[3] ?? "");
    else if (!/^[-*][ \t]/.test(line.trim())) break;
  }
  return declared;
}

type ChangedTests = ReturnType<typeof changedTests>;

function removalProblems({ removed, lowered }: ChangedTests, body: string) {
  const declared = declaredEntries(body, "Removed tests:");
  const files = removed.filter((path) => !declared.has(path));
  const counts = lowered
    .filter(({ from }) => !declared.has(from))
    .map(
      ({ from, to, before, after }) =>
        `${from}${to === from ? "" : ` (now ${to})`}: ${String(before)} -> ${String(after)}`,
    );
  const problems: string[] = [];
  if (files.length)
    problems.push(
      `The pull request deletes test files, or renames them to non-test paths, that its description's \`Removed tests:\` section does not name with a reason (docs/agents/pr-description.md, under Removed tests). List each under a \`Removed tests:\` line as \`- <path>: <reason>\`:\n${indent(files.join("\n"))}`,
    );
  if (counts.length)
    problems.push(
      `The pull request lowers the number of tests declared in files that its description's \`Removed tests:\` section does not name with a reason (docs/agents/pr-description.md, under Removed tests). Merging tests into one test.each or moving them to another file counts too. List each under a \`Removed tests:\` line as \`- <path>: <reason>\`, by its old path if renamed:\n${indent(counts.join("\n"))}`,
    );
  return problems;
}

const TIER =
  /(?<![\w./-])(?:unit|component|tooling|integration|browser)(?![\w/-])/i;
const TIME = /\b\d+[ \t]*(?:ms|s|min)\b/;

function additionProblems({ added, raised }: ChangedTests, body: string) {
  const declared = declaredEntries(body, "Added tests:");
  const needed = [
    ...added.map((path) => ({ path, change: `${path}: new file` })),
    ...raised.map(({ from, to, before, after }) => ({
      path: to,
      change: `${to}${to === from ? "" : ` (was ${from})`}: ${String(before)} -> ${String(after)}`,
    })),
  ];
  const omitted: string[] = [];
  const incomplete: string[] = [];
  for (const { path, change } of needed) {
    const text = declared.get(path);
    if (text === undefined) {
      omitted.push(change);
      continue;
    }
    const missing = [
      ...(TIER.test(text) ? [] : ["no tier"]),
      ...(TIME.test(text) ? [] : ["no time"]),
    ];
    if (missing.length) incomplete.push(`${path}: ${missing.join(", ")}`);
  }
  const format = "`- <path>: <tier>, <n> tests, <time>`";
  const problems: string[] = [];
  if (omitted.length)
    problems.push(
      `The pull request adds test files, or raises the number of tests declared in files, that its description's \`Added tests:\` section does not name (docs/agents/testing.md, under Report new tests). Moving tests in from another file or splitting a test.each counts too. List each under an \`Added tests:\` line as ${format}, by its new path if renamed:\n${indent(omitted.join("\n"))}`,
    );
  if (incomplete.length)
    problems.push(
      `The pull request description's \`Added tests:\` section has entries without a tier (unit, component, tooling, integration or browser) or a time in ms, s or min (docs/agents/testing.md, under Report new tests). Write each as ${format}:\n${indent(incomplete.join("\n"))}`,
    );
  return problems;
}

const GUARDRAIL_CHECKS = [
  "artifact-check",
  "browser-median",
  "bundle-check",
  "commit-check",
  "deploy-guard",
  "links-check",
  "merge-check",
  "outbound-check",
  "test-browser",
  "test-queue",
  "types-check",
  "verify",
  "verify-markdown",
  "verify-mode",
  "verify-seeds",
];

const GUARDRAIL_FILES = new Set([
  "eslint.config.js",
  "scripts/lib/browser-shards.ts",
  "scripts/lib/test-budget.ts",
  "knip.json",
  "commitlint.config.ts",
  "outbound.json",
  ".prettierignore",
  ".mergify.yml",
  "scripts/commitlint.test.ts",
  "scripts/dependency-policy.test.ts",
  "scripts/eslint-boundaries.test.ts",
  "scripts/eslint-design-tokens.test.ts",
  "scripts/eslint-motion-values.test.ts",
  "scripts/eslint-no-comments.test.ts",
  "scripts/test-budget.test.ts",
  ...GUARDRAIL_CHECKS.flatMap((name) => [
    `scripts/${name}.ts`,
    `scripts/${name}.test.ts`,
  ]),
]);

const GUARDRAIL_PATH =
  /^(?:\.github\/workflows|\.husky|scripts\/eslint|scripts\/seeds)\/|(?:^|\/)(?:tsconfig[^/]*\.json|vitest\.config\.ts|playwright\.config\.ts)$/;

type ReadAt = (commit: string) => string | undefined;

function allowBuilds(text = "") {
  const lines = text.split(/\r\n|\n|\r/);
  const start = lines.findIndex((line) =>
    /^(["']?)allowBuilds\1[ \t]*:/.test(line),
  );
  if (start === -1) return "";
  const length = lines
    .slice(start + 1)
    .findIndex((line) => /^[^\s#]/.test(line));
  return lines
    .slice(start, length === -1 ? undefined : start + 1 + length)
    .filter((line) => !/^\s*(?:#|$)/.test(line))
    .join("\n");
}

function scriptsAt(readAt: ReadAt, commit: string, path: string) {
  const text = readAt(commit);
  if (text === undefined) return new Map<string, string>();
  try {
    const { scripts = {} } = JSON.parse(text) as {
      scripts?: Record<string, string>;
    };
    return new Map(Object.entries(scripts));
  } catch {
    throw new Error(`${path} at ${commit} is not valid JSON.`);
  }
}

function changesGuardrail(
  path: string,
  readAt: ReadAt,
  [base, head]: readonly [string, string],
) {
  if (path === "pnpm-workspace.yaml")
    return allowBuilds(readAt(base)) !== allowBuilds(readAt(head));
  if (/(?:^|\/)package\.json$/.test(path)) {
    const before = scriptsAt(readAt, base, path);
    const after = scriptsAt(readAt, head, path);
    return (
      [...before].some(([name, script]) => after.get(name) !== script) ||
      [...after.keys()].some(
        (name) => /^(?:pre|post)/.test(name) && !before.has(name),
      )
    );
  }
  return GUARDRAIL_FILES.has(path) || GUARDRAIL_PATH.test(path);
}

interface FileChange {
  status: string;
  path: string;
}

export function changedFiles(runner: Runner, mergeBase: string, head: string) {
  const fields = runner
    .text("git", [
      "diff",
      "--name-status",
      "-z",
      "--no-renames",
      mergeBase,
      head,
    ])
    .split("\0");
  const changes: FileChange[] = [];
  for (let index = 0; index + 1 < fields.length; index += 2)
    changes.push({
      status: fields[index] ?? "",
      path: fields[index + 1] ?? "",
    });
  return changes;
}

export function changedGuardrails(
  runner: Runner,
  changes: readonly FileChange[],
  [mergeBase, head]: readonly [string, string],
) {
  return changes
    .filter(({ status, path }) => {
      const missingAt =
        status === "A" ? mergeBase : status === "D" ? head : undefined;
      const readAt: ReadAt = (commit) =>
        commit === missingAt
          ? undefined
          : runner.text("git", ["show", `${commit}:${path}`]);
      return changesGuardrail(path, readAt, [mergeBase, head]);
    })
    .map(({ path }) => path);
}

function guardrailProblem(
  runner: Runner,
  changes: readonly FileChange[],
  range: readonly [string, string],
  body: string,
) {
  const declared = declaredEntries(body, "Guardrail changes:");
  const undeclared = changedGuardrails(runner, changes, range).filter(
    (path) => !declared.has(path),
  );
  if (!undeclared.length) return undefined;
  return `The pull request changes guardrail files that its description's \`Guardrail changes:\` section does not name with a reason (docs/agents/guardrails.md). List each under a \`Guardrail changes:\` line as \`- <path>: <reason>\`:\n${indent(undeclared.join("\n"))}`;
}

const MIGRATIONS = "apps/api/migrations/";

function migrationProblem(changes: readonly FileChange[]) {
  const changed = changes
    .filter(({ status, path }) => status !== "A" && path.startsWith(MIGRATIONS))
    .map(({ path }) => path);
  if (!changed.length) return undefined;
  return `The pull request edits, renames or deletes D1 migrations already on main, which a deploy has applied. Restore each file and make the change in a new migration (docs/deployment.md, under Failure and recovery):\n${indent(changed.join("\n"))}`;
}

const HEAD_LINE = /^Head commit:[ \t]+(\S+)[ \t]*$/;

function staleHeadProblem(body: string, head: string) {
  const lines = body.split(/\r\n|\n|\r/);
  const range = evidenceRange(lines);
  if (!range) return undefined;
  const named = lines
    .slice(range.start, range.end)
    .flatMap((line) => HEAD_LINE.exec(line)?.[1] ?? []);
  const stale = named.filter((sha) => sha !== head);
  if (!stale.length) return undefined;
  return `The pull request description's \`## Evidence\` names Head commit ${stale.join(", ")}, but the pull request head is ${head}. Run pnpm pr:evidence-head <n> after each push.`;
}

interface PullRequest {
  draft?: unknown;
  user?: { login?: unknown; type?: unknown };
  head?: { ref?: unknown; repo?: { full_name?: unknown } };
  base?: { repo?: { full_name?: unknown } };
}

function pullRequest(event: string, path: string) {
  const { pull_request: value } = JSON.parse(event) as {
    pull_request?: PullRequest;
  };
  if (!value || typeof value !== "object")
    throw new Error(`${path} holds no pull_request event payload.`);
  return value;
}

function isQueueDraft({ draft, user, head, base }: PullRequest) {
  const repository = head?.repo?.full_name;
  return (
    draft === true &&
    user?.login === "mergify[bot]" &&
    user.type === "Bot" &&
    typeof head?.ref === "string" &&
    head.ref.startsWith("mergify/merge-queue/") &&
    typeof repository === "string" &&
    repository === base?.repo?.full_name
  );
}

export function checkCommits(
  args: readonly string[],
  {
    cwd = process.cwd(),
    runner = commandRunner(cwd),
    lint = commitlint,
    readFile = (path) => readFileSync(path, "utf8"),
  }: Options = {},
): Outcome {
  try {
    const { base, head, bodyFile, title, eventFile } = parse(args);
    if (
      eventFile !== undefined &&
      isQueueDraft(pullRequest(readFile(eventFile), eventFile))
    )
      return {
        status: 0,
        stdout:
          "Mergify merge queue draft: the queued pull request's own Merge check validated its metadata.",
      };
    const commits = [
      resolveCommit(runner, base, "base"),
      resolveCommit(runner, head, "head"),
    ] as const;
    const range = commits.join("..");
    const shas = runner
      .text("git", ["rev-list", "--reverse", "--no-merges", range])
      .split("\n")
      .filter(Boolean);

    const failures: string[] = [];
    for (const sha of shas) {
      const message = runner.text("git", [
        "show",
        "--no-patch",
        "--format=%B",
        sha,
      ]);
      const result = lint(message);
      if (result.status === 0) continue;
      const subject = message.split("\n", 1)[0] ?? "";
      failures.push(
        `${sha.slice(0, 12)} ${subject}\n${indent(`${result.stdout ?? ""}\n${result.stderr ?? ""}`)}`,
      );
    }

    const problems: string[] = [];
    if (failures.length)
      problems.push(
        `${String(failures.length)} of ${String(shas.length)} commits fail the commit convention (docs/agents/commits.md):\n\n${failures.join("\n\n")}`,
      );
    if (bodyFile !== undefined) {
      const body = readFile(bodyFile);
      const lines = attributionLines(body);
      if (lines.length)
        problems.push(
          `The pull request description has standalone attribution lines. Remove them:\n${indent(lines.map((line) => line.trim()).join("\n"))}`,
        );
      const tests = changedTests(runner, ...commits);
      problems.push(...removalProblems(tests, body));
      problems.push(...additionProblems(tests, body));
      const mergeBase = runner.text("git", ["merge-base", ...commits]).trim();
      const changes = changedFiles(runner, mergeBase, commits[1]);
      const guardrail = guardrailProblem(
        runner,
        changes,
        [mergeBase, commits[1]],
        body,
      );
      if (guardrail) problems.push(guardrail);
      const migration = migrationProblem(changes);
      if (migration) problems.push(migration);
      const stale = staleHeadProblem(body, commits[1]);
      if (stale) problems.push(stale);
    }
    if (title !== undefined) {
      const problem = titleProblem(title, lint);
      if (problem) problems.push(problem);
    }
    if (problems.length) return { status: 1, stderr: problems.join("\n\n") };
    return {
      status: 0,
      stdout:
        shas.length === 1
          ? "1 commit follows the commit convention."
          : `${String(shas.length)} commits follow the commit convention.`,
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => checkCommits(args));
}
