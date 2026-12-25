import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { failed, runCli, type Outcome } from "./lib/cli.ts";
import {
  issueNumber,
  normalized,
  setParent,
  setTriageState,
} from "./lib/issue.ts";
import {
  repo,
  triageStates,
  type TriageState,
  withScopeHint,
} from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";
import { lintParent, lintTicket } from "./ticket-lint.ts";

export const usage = `Usage: pnpm issue:edit <n> [--body-file <path>] [--parent-ticket] [--title <title>]
         [--parent <n>] [--state <triage label>] [--comment-file <path>]

Changes an existing Bloom issue and reads every change back. --body-file replaces the body after
it passes pnpm ticket:lint (pnpm ticket:lint --parent with --parent-ticket); nothing is written
when it fails. --parent makes the issue a sub-issue of <n>, moving it from any other parent.
--state works like pnpm issue:status <n> <triage label>. --comment-file posts a comment, such as
what changed and why, after the other changes are read back; a rerun does not repeat it while it is
the latest comment. Prints JSON: { number, url, title, parent, state, status, comment }.`;

export interface Edit {
  number: number;
  bodyFile?: string | undefined;
  parentTicket?: boolean;
  title?: string | undefined;
  parent?: number | undefined;
  state?: TriageState | undefined;
  commentFile?: string | undefined;
}

interface Saved {
  url: string;
  title: string;
  body: string;
  parent: { number: number } | null;
}

function view(runner: Runner, number: number) {
  return JSON.parse(
    runner.text("gh", [
      ...["issue", "view", String(number), "--repo", repo],
      ...["--json", "url,title,body,parent"],
    ]),
  ) as Saved;
}

function comments(runner: Runner, number: number) {
  const saved = JSON.parse(
    runner.text("gh", [
      ...["issue", "view", String(number), "--repo", repo],
      ...["--json", "comments"],
    ]),
  ) as { comments: { url: string; body: string }[] };
  return saved.comments;
}

function postComment(runner: Runner, number: number, body: string) {
  const matches = (comment: { body: string } | undefined) =>
    comment !== undefined && normalized(comment.body) === normalized(body);
  const latest = comments(runner, number).at(-1);
  if (latest && matches(latest)) return latest.url;
  const url = runner
    .text(
      "gh",
      [
        ...["issue", "comment", String(number), "--repo", repo],
        ...["--body-file", "-"],
      ],
      body,
    )
    .trim();
  if (!matches(comments(runner, number).find((saved) => saved.url === url)))
    throw new Error(
      `Read-back mismatch: #${String(number)} has no comment ${url} with the given body.`,
    );
  return url;
}

export function applyEdit(runner: Runner, edit: Edit) {
  const n = `#${String(edit.number)}`;
  const body =
    edit.bodyFile === undefined
      ? undefined
      : readFileSync(edit.bodyFile, "utf8");
  if (body !== undefined) {
    const problems = (edit.parentTicket ? lintParent : lintTicket)(body);
    if (problems.length)
      throw new Error(
        `The body fails pnpm ticket:lint${edit.parentTicket ? " --parent" : ""}:\n- ${problems.join("\n- ")}`,
      );
  }
  const comment =
    edit.commentFile === undefined
      ? undefined
      : readFileSync(edit.commentFile, "utf8");
  if (comment?.trim() === "") throw new Error("--comment-file is empty.");
  const title = edit.title?.trim();
  if (edit.title !== undefined && (!title || /[\r\n]/.test(title)))
    throw new Error("--title must be one nonempty line.");
  if (edit.parent === edit.number)
    throw new Error(`${n} cannot be its own parent.`);
  if (edit.bodyFile !== undefined || title !== undefined)
    runner.text("gh", [
      ...["issue", "edit", String(edit.number), "--repo", repo],
      ...(edit.bodyFile === undefined ? [] : ["--body-file", edit.bodyFile]),
      ...(title === undefined ? [] : ["--title", title]),
    ]);
  if (
    edit.parent !== undefined &&
    view(runner, edit.number).parent?.number !== edit.parent
  )
    setParent(runner, edit.number, edit.parent);
  const status = edit.state
    ? setTriageState(runner, edit.number, edit.state)
    : undefined;
  const saved = view(runner, edit.number);
  if (body !== undefined && normalized(saved.body) !== normalized(body))
    throw new Error(`Read-back mismatch: ${n} has a different body.`);
  if (title !== undefined && saved.title !== title)
    throw new Error(`Read-back mismatch: ${n} has a different title.`);
  if (edit.parent !== undefined && saved.parent?.number !== edit.parent)
    throw new Error(
      `Read-back mismatch: ${n} has parent ${saved.parent ? `#${String(saved.parent.number)}` : "none"}, not #${String(edit.parent)}.`,
    );
  return {
    number: edit.number,
    url: saved.url,
    title: saved.title,
    parent: saved.parent?.number ?? null,
    ...(edit.state ? { state: edit.state, status } : {}),
    ...(comment === undefined
      ? {}
      : { comment: postComment(runner, edit.number, comment) }),
  };
}

function parse(args: readonly string[]): Edit {
  const { values, positionals } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: {
      "body-file": { type: "string" },
      "parent-ticket": { type: "boolean" },
      title: { type: "string" },
      parent: { type: "string" },
      state: { type: "string" },
      "comment-file": { type: "string" },
    },
  });
  const [ref, ...rest] = positionals;
  if (!ref || rest.length) throw new Error(usage);
  const number = issueNumber(ref, "issue");
  const state = values.state;
  if (state !== undefined && !triageStates.includes(state as TriageState))
    throw new Error(`--state must be one of ${triageStates.join(", ")}.`);
  if (values["parent-ticket"] && values["body-file"] === undefined)
    throw new Error("--parent-ticket applies to --body-file.");
  const edit: Edit = {
    number,
    bodyFile: values["body-file"],
    parentTicket: values["parent-ticket"] ?? false,
    title: values.title,
    parent:
      values.parent === undefined
        ? undefined
        : issueNumber(values.parent, "parent"),
    state: state as TriageState | undefined,
    commentFile: values["comment-file"],
  };
  if (
    [
      edit.bodyFile,
      edit.title,
      edit.parent,
      edit.state,
      edit.commentFile,
    ].every((value) => value === undefined)
  )
    throw new Error(`Nothing to change.\n\n${usage}`);
  return edit;
}

export function editIssue(args: readonly string[], runner: Runner): Outcome {
  try {
    const result = applyEdit(runner, parse(args));
    return { status: 0, stdout: JSON.stringify(result, null, 2) };
  } catch (error) {
    return failed(withScopeHint(error));
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => editIssue(args, systemRunner));
}
