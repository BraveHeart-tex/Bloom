import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { repo, setStatus } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

const usage = `Usage: pnpm issue:start <issue number or URL>

Starts work on a Bloom issue. Refuses a closed issue or one with an open blocker. Otherwise sets
the issue's Bloom Project Status to In Progress, adding it to the Project first, saves the body's
PNG attachments to a temporary folder and prints JSON:
{ issue, images, parent, subIssues, blockedBy, base }. Creates no branch or worktree.`;

interface Relation {
  number: number;
  state: string;
}

interface RawIssue {
  number: number;
  title: string;
  url: string;
  body: string;
  state: string;
  comments: {
    author: { login: string } | null;
    createdAt: string;
    body: string;
  }[];
  parent: Relation | null;
  subIssues: { nodes: Relation[] } | null;
  blockedBy: { nodes: Relation[] } | null;
}

const ATTACHMENT = /https:\/\/github\.com\/user-attachments\/assets\/[\w-]+/g;
const PNG = [0x89, 0x50, 0x4e, 0x47];

/** Each attachment with its saved path, or null for a failed download or another file type. */
function saveImages(body: string, runner: Runner) {
  const urls = [...new Set(body.match(ATTACHMENT))];
  const folder = urls.length ? mkdtempSync(join(tmpdir(), "bloom-issue-")) : "";
  return urls.map((url) => {
    try {
      const data = runner.bytes("gh", ["api", url]);
      if (!PNG.every((byte, index) => data[index] === byte))
        return { url, path: null };
      const path = join(folder, `${url.split("/").at(-1) ?? "image"}.png`);
      writeFileSync(path, data);
      return { url, path };
    } catch {
      return { url, path: null };
    }
  });
}

const relation = ({ number, state }: Relation): Relation => ({ number, state });

function refusal(issue: {
  number: number;
  state: string;
  blockedBy: Relation[];
}) {
  if (issue.state !== "OPEN")
    return `#${String(issue.number)} is ${issue.state.toLowerCase()}.`;
  const open = issue.blockedBy.filter((blocker) => blocker.state === "OPEN");
  if (open.length) {
    const numbers = open
      .map((blocker) => `#${String(blocker.number)}`)
      .join(", ");
    return `#${String(issue.number)} has open blockers: ${numbers}.`;
  }
  return undefined;
}

export function startIssue(ref: string | undefined, runner: Runner): Outcome {
  try {
    if (!ref) throw new Error(usage);
    const raw = JSON.parse(
      runner.text("gh", [
        ...["issue", "view", ref, "--repo", repo, "--json"],
        "number,title,url,body,state,comments,parent,subIssues,blockedBy",
      ]),
    ) as RawIssue;
    if (raw.url !== `https://github.com/${repo}/issues/${String(raw.number)}`) {
      throw new Error(`Expected an issue in ${repo}, got ${raw.url}.`);
    }
    const blockedBy = (raw.blockedBy?.nodes ?? []).map(relation);
    const reason = refusal({ ...raw, blockedBy });
    if (reason) throw new Error(`Not starting: ${reason}`);
    const base = runner.text("git", ["rev-parse", "HEAD"]).trim();
    setStatus(runner, raw.number, "In Progress");
    const { number, title, url, body } = raw;
    const comments = raw.comments.map((comment) => ({
      author: comment.author?.login ?? null,
      createdAt: comment.createdAt,
      body: comment.body,
    }));
    const started = {
      issue: { number, title, url, body, comments },
      images: saveImages(body, runner),
      parent: raw.parent ? relation(raw.parent) : null,
      subIssues: (raw.subIssues?.nodes ?? []).map(relation),
      blockedBy,
      base,
    };
    return { status: 0, stdout: JSON.stringify(started, null, 2) };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, ([ref, ...rest]) =>
    rest.length ? failed(new Error(usage)) : startIssue(ref, systemRunner),
  );
}
