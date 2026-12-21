import { readFileSync } from "node:fs";
import { failed, runCli, type Outcome } from "./lib/cli.ts";
import {
  editField,
  ensureProjectIssue,
  option,
  priorities,
  type Priority,
  readItemFields,
  readProject,
  repo,
  statusFor,
  triageStates,
  type TriageState,
  withScopeHint,
} from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";
import { lintTicket } from "./ticket-lint.ts";

const usage = `Usage: pnpm issue:create --title <title> --body-file <path> --priority <Urgent|High|Medium|Low>
         [--state <triage label>] [--category <bug|enhancement>]
         [--parent <n>] [--blocked-by <n,n>] [--resume <n>]

Creates one non-parent Bloom issue. Before writing anything it lints the body (pnpm ticket:lint),
checks every input, reads the Bloom Project's Status and Priority options and the relation targets.
Then it creates the issue with exactly one triage state label (default needs-triage) and the
category label, adds it to the Bloom Project with its Priority and the Status that matches the
state (To Do for ready-for-agent or ready-for-human, Canceled for wontfix, Backlog otherwise),
and sets the parent and blocked-by relations natively. It reads everything back and prints JSON:
{ number, url, labels, status, priority, parent, blockedBy }.

When a step fails after the issue exists, rerun with the same inputs and --resume <n>: it checks
the issue still matches the inputs, refuses any difference, and finishes only what is missing.`;

const categories = ["bug", "enhancement"] as const;
const valued = [
  "title",
  "body-file",
  "priority",
  "state",
  "category",
  "parent",
  "blocked-by",
  "resume",
] as const;
type Name = (typeof valued)[number];

function parse(args: readonly string[]) {
  const options: Partial<Record<Name, string>> = {};
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i]?.replace(/^--/, "") as Name;
    const value = args[i + 1];
    if (!args[i]?.startsWith("--") || !valued.includes(name))
      throw new Error(`Unknown option ${String(args[i])}.\n\n${usage}`);
    if (name in options) throw new Error(`--${name} is given twice.`);
    if (value === undefined || value.startsWith("--") || !value.trim())
      throw new Error(`--${name} needs a value.`);
    options[name] = value;
  }
  return options;
}

function issueNumber(value: string, name: string) {
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)))
    throw new Error(`--${name} takes issue numbers, not ${value}.`);
  return Number(value);
}

const oneOf = <T extends string>(
  values: readonly T[],
  value: string,
  name: string,
): T => {
  if (!values.includes(value as T))
    throw new Error(`--${name} must be one of ${values.join(", ")}.`);
  return value as T;
};

/** The issue to create, from checked inputs. Reads only the body file. */
function spec(args: readonly string[]) {
  const options = parse(args);
  for (const name of ["title", "body-file", "priority"] as const)
    if (!options[name]) throw new Error(`--${name} is required.\n\n${usage}`);
  const title = options.title?.trim() ?? "";
  const priority = oneOf<Priority>(
    priorities,
    options.priority ?? "",
    "priority",
  );
  const state = oneOf<TriageState>(
    triageStates,
    options.state ?? "needs-triage",
    "state",
  );
  const category = options.category
    ? oneOf(categories, options.category, "category")
    : undefined;
  const parent = options.parent ? issueNumber(options.parent, "parent") : null;
  const blockedBy = options["blocked-by"]
    ? options["blocked-by"].split(",").map((n) => issueNumber(n, "blocked-by"))
    : [];
  if (new Set(blockedBy).size !== blockedBy.length)
    throw new Error("--blocked-by names an issue twice.");
  if (parent && blockedBy.includes(parent))
    throw new Error(`#${String(parent)} cannot be both parent and blocker.`);
  const resume = options.resume ? issueNumber(options.resume, "resume") : null;
  if (resume && (resume === parent || blockedBy.includes(resume)))
    throw new Error(`#${String(resume)} cannot be related to itself.`);
  const bodyFile = options["body-file"] ?? "";
  const body = readFileSync(bodyFile, "utf8");
  const problems = lintTicket(body);
  if (problems.length)
    throw new Error(
      `The body fails pnpm ticket:lint:\n- ${problems.join("\n- ")}`,
    );
  return {
    title,
    body,
    bodyFile,
    labels: [...(category ? [category] : []), state],
    status: statusFor(state),
    priority,
    parent,
    blockedBy,
    resume,
  };
}

type Spec = ReturnType<typeof spec>;

interface Saved {
  number: number;
  url: string;
  title: string;
  body: string;
  labels: { name: string }[];
  parent: { number: number } | null;
  blockedBy: { nodes: { number: number }[] } | null;
}

const normalized = (text: string) => text.replace(/\r\n?/g, "\n").trimEnd();
const sorted = (values: readonly (string | number)[]) =>
  JSON.stringify([...values].map(String).sort());

function view(runner: Runner, number: number): Saved {
  return JSON.parse(
    runner.text("gh", [
      ...["issue", "view", String(number), "--repo", repo, "--json"],
      "number,url,title,body,labels,parent,blockedBy",
    ]),
  ) as Saved;
}

/** Why the saved issue differs from the spec, or undefined when it matches. */
function difference(saved: Saved, expected: Spec, complete: boolean) {
  const n = `#${String(saved.number)}`;
  if (saved.title !== expected.title) return `${n} has a different title.`;
  if (normalized(saved.body) !== normalized(expected.body))
    return `${n} has a different body.`;
  if (sorted(saved.labels.map(({ name }) => name)) !== sorted(expected.labels))
    return `${n} has labels ${saved.labels.map(({ name }) => name).join(", ") || "none"}, not ${expected.labels.join(", ")}.`;
  const parent = saved.parent?.number ?? null;
  if (parent !== null && parent !== expected.parent)
    return `${n} has parent #${String(parent)}, not ${expected.parent ? `#${String(expected.parent)}` : "none"}.`;
  const blockers = (saved.blockedBy?.nodes ?? []).map(({ number }) => number);
  const extra = blockers.filter((b) => !expected.blockedBy.includes(b));
  if (extra.length)
    return `${n} is also blocked by ${extra.map((b) => `#${String(b)}`).join(", ")}.`;
  if (complete && parent !== expected.parent) return `${n} has no parent.`;
  if (complete && blockers.length !== expected.blockedBy.length)
    return `${n} is missing a blocked-by relation.`;
  return undefined;
}

/** The REST database ID of a Bloom issue, refusing a pull request or a missing issue. */
function databaseId(runner: Runner, number: number) {
  let raw: string;
  try {
    raw = runner.text("gh", ["api", `repos/${repo}/issues/${String(number)}`]);
  } catch (error) {
    throw new Error(`#${String(number)} is not an issue in ${repo}.`, {
      cause: error,
    });
  }
  const found = JSON.parse(raw) as { id: number; pull_request?: unknown };
  if (found.pull_request)
    throw new Error(`#${String(number)} is a pull request, not an issue.`);
  return found.id;
}

export function createIssue(args: readonly string[], runner: Runner): Outcome {
  let issue: { number: number; url: string } | undefined;
  try {
    const expected = spec(args);
    const project = readProject(runner);
    const status = option(project, "status", expected.status);
    const priority = option(project, "priority", expected.priority);
    const targets = new Map(
      [
        ...(expected.parent ? [expected.parent] : []),
        ...expected.blockedBy,
      ].map((n) => [n, databaseId(runner, n)]),
    );
    if (expected.resume) {
      const saved = view(runner, expected.resume);
      const reason = difference(saved, expected, false);
      if (reason)
        throw new Error(
          `Not resuming: ${reason} --resume finishes an issue created from these same inputs; it never edits one.`,
        );
      issue = { number: saved.number, url: saved.url };
    } else {
      const created = runner.text("gh", [
        ...["issue", "create", "--repo", repo, "--title", expected.title],
        ...["--body-file", expected.bodyFile],
        ...expected.labels.flatMap((label) => ["--label", label]),
      ]);
      const url = created.trim().split("\n").at(-1) ?? "";
      const number = Number(url.split("/").at(-1));
      if (!Number.isSafeInteger(number) || !url.startsWith("https://"))
        throw new Error(`gh issue create printed no issue URL: ${created}`);
      issue = { number, url };
    }
    const { number } = issue;

    const saved = view(runner, number);
    if (expected.parent && !saved.parent)
      runner.text("gh", [
        ...["api", "--method", "POST"],
        `repos/${repo}/issues/${String(expected.parent)}/sub_issues`,
        ...["-F", `sub_issue_id=${String(databaseId(runner, number))}`],
      ]);
    const blockers = (saved.blockedBy?.nodes ?? []).map((b) => b.number);
    for (const blocker of expected.blockedBy)
      if (!blockers.includes(blocker))
        runner.text("gh", [
          ...["api", "--method", "POST"],
          `repos/${repo}/issues/${String(number)}/dependencies/blocked_by`,
          ...["-F", `issue_id=${String(targets.get(blocker))}`],
        ]);

    const item = ensureProjectIssue(runner, project, number);
    const fields = readItemFields(runner, project, item.id);
    if (fields.status !== expected.status)
      editField(runner, project, item.id, status);
    if (fields.priority !== expected.priority)
      editField(runner, project, item.id, priority);

    const reason = difference(view(runner, number), expected, true);
    if (reason) throw new Error(`Read-back mismatch: ${reason}`);
    const after = readItemFields(runner, project, item.id);
    if (
      after.status !== expected.status ||
      after.priority !== expected.priority
    )
      throw new Error(
        `Read-back mismatch: #${String(number)} has Status ${String(after.status)} and Priority ${String(after.priority)}.`,
      );
    const result = {
      number,
      url: issue.url,
      labels: expected.labels,
      status: expected.status,
      priority: expected.priority,
      parent: expected.parent,
      blockedBy: expected.blockedBy,
    };
    return { status: 0, stdout: JSON.stringify(result, null, 2) };
  } catch (error) {
    const outcome = failed(withScopeHint(error));
    if (!issue) return outcome;
    return {
      ...outcome,
      stderr: `${String(outcome.stderr)}\n${issue.url || `#${String(issue.number)}`} exists. Rerun with the same inputs and --resume ${String(issue.number)}.`,
    };
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => createIssue(args, systemRunner));
}
