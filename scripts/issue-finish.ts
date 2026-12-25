import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { buildEntry, type EntryFields, readTemplate } from "./evidence-post.ts";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { MAIN_VERIFY, MAINTENANCE, repo } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

export const usage = `Usage: pnpm issue:finish <issue> --evidence <file> [--commit <sha>]
       pnpm issue:finish <issue> --existing-evidence <comment URL>

Closes a Bloom issue whose work has no PR to close it on merge (closeout:pr closes PR work), once
its commit is on main and CI is green, or with an existing evidence comment.

A read-only preflight writes nothing on any refusal. It refuses a closed issue, the pinned
maintenance issue (#84) and an issue with no Acceptance criteria boxes. With --evidence it also
refuses a commit (default: HEAD; pass the merged squash commit) that is not on a freshly fetched
origin/main, or whose verify run on main is missing, failed or still running. That run is the
\`${MAIN_VERIFY.job}\` job of ${MAIN_VERIFY.workflow}; the deploy after it does not count.

Then it ticks the Acceptance criteria, posts one evidence entry naming the commit and its verify
run (or reuses the --existing-evidence comment) and closes the issue as completed, reading each
write back. A re-run after a partial failure reaches the same state without a duplicate comment.

  --evidence <file>             an evidence:post template (see pnpm evidence:post --help) without
                                Commit; Environment defaults to CI and the verify run link is
                                added to Artifacts
  --commit <sha>                the pushed commit, HEAD by default
  --existing-evidence <url>     a comment on the issue, such as a design approval, for work with
                                no commit: skips the commit and CI checks

Project Status Done comes from the Project's "Item closed" workflow.`;

const options = {
  evidence: { type: "string" },
  "existing-evidence": { type: "string" },
  commit: { type: "string" },
} as const;

interface Deps {
  runner: Runner;
  readFile: (path: string) => string;
  today: () => Date;
}

export interface Issue {
  number: number;
  url: string;
  state: string;
  stateReason: string | null;
  body: string;
  comments: { url: string; body: string }[];
}

interface Run {
  databaseId: number;
  status: string;
  url: string;
}

interface Job {
  name: string;
  status: string;
  conclusion: string;
  url: string;
}

export function refuse(message: string): never {
  throw new Error(`Not finishing: ${message}`);
}

function tickCriteria(text: string) {
  let inCriteria = false;
  let boxes = 0;
  const lines = text.split("\n").map((line) => {
    if (/^(#{1,6} |\*\*)/.test(line)) {
      inCriteria =
        /^(?:#{1,6} Acceptance criteria:?|\*\*Acceptance criteria:?\*\*:?)\s*$/i.test(
          line,
        );
    } else if (inCriteria && /^\s*[-*] \[[ xX]\] /.test(line)) {
      boxes += 1;
      return line.replace(/^(\s*[-*] )\[ \]/, "$1[x]");
    }
    return line;
  });
  return { body: lines.join("\n"), boxes };
}

export const marker = (sha: string) => `<!-- issue:finish ${sha} -->`;

export function readIssue(runner: Runner, number: string): Issue {
  return JSON.parse(
    runner.text("gh", [
      ...["issue", "view", number, "--repo", repo, "--json"],
      "number,url,state,stateReason,body,comments",
    ]),
  ) as Issue;
}

function pushedCommit(runner: Runner, ref: string) {
  const sha = runner
    .text("git", ["rev-parse", "--verify", `${ref}^{commit}`])
    .trim();
  runner.text("git", ["fetch", "origin", "main"]);
  try {
    runner.text("git", ["merge-base", "--is-ancestor", sha, "origin/main"]);
  } catch {
    refuse(`Commit ${sha} is not on origin/main: push it to main first.`);
  }
  return sha;
}

function greenRun(runner: Runner, sha: string) {
  const runs = JSON.parse(
    runner.text("gh", [
      ...["run", "list", "--repo", repo, "--workflow", MAIN_VERIFY.workflow],
      ...["--branch", "main", "--event", "push", "--commit", sha],
      ...["--limit", "1", "--json", "databaseId,status,url"],
    ]),
  ) as Run[];
  const run = runs[0];
  if (!run)
    refuse(
      `No verify run on main for ${sha}: wait for CI to start, then re-run.`,
    );
  const { jobs } = JSON.parse(
    runner.text("gh", [
      ...["run", "view", String(run.databaseId), "--repo", repo],
      ...["--json", "jobs"],
    ]),
  ) as { jobs: Job[] };
  const { status, conclusion, url } = jobs.find(
    ({ name }) => name === MAIN_VERIFY.job,
  ) ?? { ...run, conclusion: "without a verify job" };
  if (status !== "completed") {
    refuse(
      `The verify run for ${sha} is still ${status}: ${url}. Re-run when it is green.`,
    );
  }
  if (conclusion !== "success") {
    refuse(
      `The verify run for ${sha} ended ${conclusion}: ${url}. Fix main first.`,
    );
  }
  return url;
}

function entry(fields: EntryFields, sha: string, ci: string, today: Date) {
  if (fields.Commit !== undefined && fields.Commit !== sha) {
    refuse(
      `The evidence file names commit ${fields.Commit}, not the pushed ${sha}: drop its Commit line.`,
    );
  }
  const artifacts = fields.Artifacts?.trim();
  const body = buildEntry(
    {
      ...fields,
      Commit: sha,
      Environment: fields.Environment ?? "CI",
      Artifacts: [
        `verify run ${ci}`,
        ...(artifacts && artifacts !== "none" ? [artifacts] : []),
      ].join("; "),
    },
    today,
  );
  return `${body}\n${marker(sha)}\n`;
}

export function eligibleIssue(issue: Issue) {
  const number = String(issue.number);
  if (issue.url !== `https://github.com/${repo}/issues/${number}`) {
    refuse(`expected an issue in ${repo}, got ${issue.url}.`);
  }
  if (issue.number === MAINTENANCE) {
    refuse(`#${number} is the pinned maintenance issue and is never closed.`);
  }
  const ticked = tickCriteria(issue.body);
  if (!ticked.boxes) refuse(`#${number} has no Acceptance criteria boxes.`);
  return ticked;
}

type Evidence = { existing: string } | { commit: string; body: string };

export const evidenceComment = (
  comments: Issue["comments"],
  evidence: Evidence,
) =>
  comments.find((c) =>
    "existing" in evidence
      ? c.url === evidence.existing
      : c.body.includes(marker(evidence.commit)),
  );

export function completeIssue(
  runner: Runner,
  issue: Issue,
  ticked: { body: string; boxes: number },
  evidence: Evidence,
) {
  const number = String(issue.number);
  let comment = "";

  const steps: [name: string, step: () => void][] = [
    [
      "tick criteria",
      () => {
        if (ticked.body !== issue.body) {
          runner.text(
            "gh",
            ["issue", "edit", number, "--repo", repo, "--body-file", "-"],
            ticked.body,
          );
        }
        const read = readIssue(runner, number).body;
        const check = tickCriteria(read);
        if (check.body !== read || check.boxes !== ticked.boxes) {
          throw new Error(`read-back: #${number} criteria are not all ticked.`);
        }
      },
    ],
    [
      "existing" in evidence ? "verify existing evidence" : "post evidence",
      () => {
        if (
          "commit" in evidence &&
          !evidenceComment(issue.comments, evidence)
        ) {
          runner.text(
            "gh",
            ["issue", "comment", number, "--repo", repo, "--body-file", "-"],
            evidence.body,
          );
        }
        const read = evidenceComment(
          readIssue(runner, number).comments,
          evidence,
        );
        if (!read) {
          throw new Error(
            `read-back: no evidence comment ${"existing" in evidence ? evidence.existing : `citing ${evidence.commit}`} on #${number}.`,
          );
        }
        comment = read.url;
      },
    ],
    [
      "close as completed",
      () => {
        if (readIssue(runner, number).state === "OPEN") {
          runner.text("gh", [
            ...["issue", "close", number, "--repo", repo],
            ...["--reason", "completed"],
          ]);
        }
        const read = readIssue(runner, number);
        if (read.state !== "CLOSED" || read.stateReason !== "COMPLETED") {
          throw new Error(`read-back: #${number} is not closed as completed.`);
        }
      },
    ],
  ];

  const verified: string[] = [];
  for (const [index, [name, step]] of steps.entries()) {
    try {
      step();
      verified.push(name);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(
        [
          `Stopped at "${name}" for ${issue.url}: ${reason}`,
          `Verified writes: ${verified.join(", ") || "none"}.`,
          `Remaining steps: ${steps
            .slice(index)
            .map(([remaining]) => remaining)
            .join(", ")}.`,
        ].join("\n"),
        { cause: error },
      );
    }
  }
  return comment;
}

function preflight(
  ref: string,
  values: Record<string, string | undefined>,
  deps: Deps,
) {
  const { runner } = deps;
  const evidence = values.evidence;
  const existing = values["existing-evidence"];
  const issue = readIssue(runner, ref);
  const number = String(issue.number);
  const ticked = eligibleIssue(issue);
  if (issue.state !== "OPEN")
    refuse(`#${number} is ${issue.state.toLowerCase()}.`);

  if (existing !== undefined) {
    if (!issue.comments.some((comment) => comment.url === existing)) {
      refuse(`${existing} is not a comment on #${number}.`);
    }
    return { issue, ticked, commit: null, ci: null, existing, body: "" };
  }
  const sha = pushedCommit(runner, values.commit ?? "HEAD");
  const ci = greenRun(runner, sha);
  const fields = readTemplate(evidence ?? "", deps.readFile(evidence ?? ""));
  const body = entry(fields, sha, ci, deps.today());
  return { issue, ticked, commit: sha, ci, existing: undefined, body };
}

export function finishIssue(args: string[], deps: Deps): Outcome {
  try {
    const { values, positionals } = parseArgs({
      args,
      options,
      allowPositionals: true,
    });
    const [ref, ...extra] = positionals;
    const modes = [values.evidence, values["existing-evidence"]].filter(
      (value) => value !== undefined,
    );
    if (
      ref === undefined ||
      extra.length ||
      modes.length !== 1 ||
      (values.commit !== undefined && values.evidence === undefined)
    ) {
      throw new Error(usage);
    }
    const { issue, ticked, commit, ci, existing, body } = preflight(
      ref,
      values,
      deps,
    );
    const comment = completeIssue(
      deps.runner,
      issue,
      ticked,
      commit === null ? { existing } : { commit, body },
    );
    const result = {
      issue: issue.url,
      commit,
      ci,
      criteria: ticked.boxes,
      comment,
      state: "CLOSED",
    };
    return { status: 0, stdout: JSON.stringify(result, null, 2) };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) =>
    finishIssue(args, {
      runner: systemRunner,
      readFile: (path) => readFileSync(path, "utf8"),
      today: () => new Date(),
    }),
  );
}
