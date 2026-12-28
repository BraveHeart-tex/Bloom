import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

const COMMENT_LIMIT = 500;

export const usage = `Usage: pnpm -s issue:context [<issue number or URL>] [--with <n,n>]

Prints what triage reads about a Bloom issue and changes nothing. JSON:
{ issue, parent, siblings, subIssues, blockedBy, blocking }. issue carries its body, labels,
Project status and comments. Each related issue is only { number, state, title }.

--with prints the issues that matter as related: [{ number, title, state, labels, body, comments }].
Bodies are whole. A comment over ${String(COMMENT_LIMIT)} characters is cut, with cutCharacters saying how many are
missing and url leading to the rest. Without an issue argument only related is printed, so a second
call does not repeat the first issue. pnpm issue:start starts work instead.`;

interface Relation {
  number: number;
  state: string;
  title: string;
}

interface Relations {
  nodes: Relation[];
}

interface RawRelated extends Relation {
  url: string;
  body: string;
  labels: { name: string }[];
  comments: {
    author: { login: string } | null;
    createdAt: string;
    body: string;
    url: string;
  }[];
}

interface RawIssue extends RawRelated {
  projectItems: { title: string; status: { name: string } | null }[];
  parent: Relation | null;
  subIssues: Relations;
  blockedBy: Relations;
  blocking: Relations;
}

const relation = ({ number, state, title }: Relation): Relation => ({
  number,
  state,
  title,
});

const relations = ({ nodes }: Relations) => nodes.map(relation);

function view(runner: Runner, ref: string, fields: string) {
  return JSON.parse(
    runner.text("gh", [
      ...["issue", "view", ref, "--repo", repo],
      ...["--json", fields],
    ]),
  ) as unknown;
}

function siblingsOf(runner: Runner, issue: RawIssue) {
  if (!issue.parent) return [];
  const { subIssues } = view(
    runner,
    String(issue.parent.number),
    "subIssues",
  ) as Pick<RawIssue, "subIssues">;
  return relations(subIssues).filter(({ number }) => number !== issue.number);
}

function requireBloomIssue({ url, number }: RawRelated) {
  if (url !== `https://github.com/${repo}/issues/${String(number)}`)
    throw new Error(`Expected an issue in ${repo}, got ${url}.`);
}

function mainIssue(runner: Runner, ref: string) {
  const raw = view(
    runner,
    ref,
    "number,title,url,state,body,labels,projectItems,comments,parent,subIssues,blockedBy,blocking",
  ) as RawIssue;
  requireBloomIssue(raw);
  const { number, title, url, state, body } = raw;
  return {
    issue: {
      number,
      title,
      url,
      state,
      status:
        raw.projectItems.find((item) => item.title === "Bloom")?.status?.name ??
        null,
      labels: raw.labels.map(({ name }) => name),
      body,
      comments: raw.comments.map((comment) => ({
        author: comment.author?.login ?? null,
        createdAt: comment.createdAt,
        body: comment.body,
      })),
    },
    parent: raw.parent && relation(raw.parent),
    siblings: siblingsOf(runner, raw),
    subIssues: relations(raw.subIssues),
    blockedBy: relations(raw.blockedBy),
    blocking: relations(raw.blocking),
  };
}

function relatedIssue(runner: Runner, ref: string) {
  const raw = view(
    runner,
    ref,
    "number,title,url,state,body,labels,comments",
  ) as RawRelated;
  requireBloomIssue(raw);
  return {
    ...relation(raw),
    labels: raw.labels.map(({ name }) => name),
    body: raw.body,
    comments: raw.comments.map(({ author, createdAt, body, url }) => ({
      author: author?.login ?? null,
      createdAt,
      body: body.slice(0, COMMENT_LIMIT),
      ...(body.length > COMMENT_LIMIT && {
        cutCharacters: body.length - COMMENT_LIMIT,
        url,
      }),
    })),
  };
}

function relatedNumbers(list: string) {
  const numbers = list.split(",").map((part) => part.trim().replace(/^#/, ""));
  if (!numbers.every((part) => /^[1-9]\d*$/.test(part)))
    throw new Error(`--with takes issue numbers such as 33,60, got "${list}".`);
  return [...new Set(numbers)];
}

export function issueContext(args: string[], runner: Runner): Outcome {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { with: { type: "string" } },
    });
    const [ref, ...rest] = positionals;
    if (rest.length || (!ref && values.with === undefined))
      throw new Error(usage);
    const numbers =
      values.with === undefined ? undefined : relatedNumbers(values.with);
    const context = {
      ...(ref && mainIssue(runner, ref)),
      ...(numbers && {
        related: numbers.map((number) => relatedIssue(runner, number)),
      }),
    };
    return { status: 0, stdout: JSON.stringify(context, null, 2) };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => issueContext(args, systemRunner));
}
