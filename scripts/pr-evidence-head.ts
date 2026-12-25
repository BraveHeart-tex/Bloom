import { parseArgs } from "node:util";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { evidenceRange } from "./lib/evidence.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

export const usage = `Usage: pnpm pr:evidence-head <pr number|url|branch> [--head <sha>]

Rewrites the \`Head commit:\` line of an open PR's \`## Evidence\` section to the full commit SHA
given as --head: run it just before pushing that commit, so the push's commit-metadata run reads
the new line. Without --head it writes the head GitHub reports, which can be stale right after a
push. Changes nothing else in the description and refuses a closed PR.`;

const FULL_SHA = /^[0-9a-f]{40}$/i;
const HEAD_LINE = /^(Head commit:[ \t]+)[0-9a-fA-F]{4,40}([ \t]*\r?)$/;

interface PullRequest {
  body: string;
  headRefOid: string;
  state: string;
  url: string;
}

export function withHeadCommit(
  body: string,
  head: string,
  url: string,
): string | null {
  const lines = body.split("\n");
  const range = evidenceRange(lines);
  const matches: number[] = [];
  for (let index = range?.start ?? 0; index < (range?.end ?? 0); index++) {
    if (HEAD_LINE.test(lines[index] ?? "")) matches.push(index);
  }
  const [index] = matches;
  if (matches.length !== 1 || index === undefined) {
    throw new Error(
      `${url}: expected one Head commit: line in ## Evidence, found ${String(matches.length)}.`,
    );
  }
  const line = lines[index] ?? "";
  if (line.trim() === `Head commit: ${head}`) return null;
  lines[index] = line.replace(
    HEAD_LINE,
    (_, prefix: string, suffix: string) => prefix + head + suffix,
  );
  return lines.join("\n");
}

export function refreshEvidenceHead(
  selector: string,
  runner: Runner,
  given?: string,
): Outcome {
  try {
    if (given !== undefined && !FULL_SHA.test(given))
      throw new Error(
        `--head needs a full 40-character commit SHA, not ${given}.`,
      );
    const pr = JSON.parse(
      runner.text("gh", [
        "pr",
        "view",
        selector,
        "--json",
        "body,headRefOid,state,url",
      ]),
    ) as PullRequest;
    if (pr.state !== "OPEN")
      throw new Error(`Pull request is not open: ${pr.url}`);
    const head = given ?? pr.headRefOid;
    if (!FULL_SHA.test(head)) {
      throw new Error(
        `GitHub did not report a valid head commit for ${pr.url}.`,
      );
    }

    const body = withHeadCommit(pr.body, head, pr.url);
    if (body === null) {
      return {
        status: 0,
        stdout: `${pr.url}: Head commit already ${head}.`,
      };
    }
    runner.text("gh", ["pr", "edit", pr.url, "--body-file", "-"], body);
    return {
      status: 0,
      stdout: `${pr.url}: Head commit set to ${head}.`,
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const { values, positionals } = parseArgs({
      args,
      options: { head: { type: "string" } },
      allowPositionals: true,
    });
    const [selector, ...rest] = positionals;
    return !selector || rest.length
      ? failed(new Error(usage))
      : refreshEvidenceHead(selector, systemRunner, values.head);
  });
}
