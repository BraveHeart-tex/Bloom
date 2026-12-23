import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { evidenceRange } from "./lib/evidence.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

const usage = `Usage: pnpm pr:evidence-head <pr number|url|branch>

After a new push, rewrites the \`Head commit:\` line of an open PR's \`## Evidence\` section to the
PR's current head commit. Changes nothing else in the description and refuses a closed PR.`;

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

export function refreshEvidenceHead(selector: string, runner: Runner): Outcome {
  try {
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
    if (!/^[0-9a-f]{40}$/i.test(pr.headRefOid)) {
      throw new Error(
        `GitHub did not report a valid head commit for ${pr.url}.`,
      );
    }

    const body = withHeadCommit(pr.body, pr.headRefOid, pr.url);
    if (body === null) {
      return {
        status: 0,
        stdout: `${pr.url}: Head commit already ${pr.headRefOid}.`,
      };
    }
    runner.text("gh", ["pr", "edit", pr.url, "--body-file", "-"], body);
    return {
      status: 0,
      stdout: `${pr.url}: Head commit set to ${pr.headRefOid}.`,
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, ([selector, ...rest]) =>
    !selector || selector.startsWith("-") || rest.length
      ? failed(new Error(usage))
      : refreshEvidenceHead(selector, systemRunner),
  );
}
