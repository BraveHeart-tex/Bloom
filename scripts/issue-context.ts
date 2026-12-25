import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

export const usage = `Usage: pnpm -s issue:context <issue number or URL>

Prints what triage reads about a Bloom issue and changes nothing. JSON:
{ issue, parent, siblings, subIssues, blockedBy, blocking }. issue carries its body, labels,
Project status and comments. Each related issue is only { number, state, title }, so read the body
of one that matters with gh issue view <n>. pnpm issue:start starts work instead.`;

interface Relation {
  number: number;
  state: string;
  title: string;
}

interface Relations {
  nodes: Relation[];
}

interface RawIssue {
  number: number;
  title: string;
  url: string;
  state: string;
  body: string;
  labels: { name: string }[];
  projectItems: { title: string; status: { name: string } | null }[];
  comments: {
    author: { login: string } | null;
    createdAt: string;
    body: string;
  }[];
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

export function issueContext(ref: string | undefined, runner: Runner): Outcome {
  try {
    if (!ref) throw new Error(usage);
    const raw = view(
      runner,
      ref,
      "number,title,url,state,body,labels,projectItems,comments,parent,subIssues,blockedBy,blocking",
    ) as RawIssue;
    if (raw.url !== `https://github.com/${repo}/issues/${String(raw.number)}`)
      throw new Error(`Expected an issue in ${repo}, got ${raw.url}.`);
    const { number, title, url, state, body } = raw;
    const context = {
      issue: {
        number,
        title,
        url,
        state,
        status:
          raw.projectItems.find((item) => item.title === "Bloom")?.status
            ?.name ?? null,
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
    return { status: 0, stdout: JSON.stringify(context, null, 2) };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, ([ref, ...rest]) =>
    rest.length ? failed(new Error(usage)) : issueContext(ref, systemRunner),
  );
}
