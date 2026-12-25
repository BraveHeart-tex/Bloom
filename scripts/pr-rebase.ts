import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { changedFiles, changedGuardrails } from "./commit-check.ts";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { evidenceRange } from "./lib/evidence.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";
import { withHeadCommit } from "./pr-evidence-head.ts";

export const usage = `Usage: pnpm pr:rebase <pr number|url|branch> [--guardrails-approved <sha>]

Rebases an open PR's branch on origin/main and updates the PR. It works in the worktree that has the
branch checked out or is rebasing it, or checks the branch out into .claude/worktrees/pr-<n>. It
refuses a PR whose base is not main (a stacked PR whose lower PR is still open), uncommitted changes
and a local branch that does not start with the PR's commits, except those already on origin/main as
\`<subject> (#<pr>)\`, such as a stacked PR's squash-merged lower commits: it names each. Local
commits after the PR's, such as a fix for a semantic conflict, are pushed and named.

On a conflict it stops mid-rebase and prints the commit being applied, the commit on origin/main it
already landed as, if any (then see the pr-rebase skill), each conflicted file with the origin/main
commits that touched it and its conflict hunks, and the files both sides changed that are not in
conflict. It cuts hunks, never the rest, to print at most 7,000 characters, and says what it cut.
Resolve the files, \`git add\` them, run \`git -c core.editor=true rebase --continue\` in the
worktree, and run pnpm pr:rebase again; until then a rerun prints the stop again. Once the branch is
on origin/main it runs pnpm verify and pnpm commit:check origin/main HEAD with the PR's title and
its description, whose \`## Evidence\` \`Head commit:\` it sets to the rebased commit. When both
pass it compares the patch of each guardrail file (docs/agents/guardrails.md)
with the one on the PR's last head, each from its own merge base with origin/main, ignoring
line numbers and the heading git prints after them. A changed or new patch stops it: it prints the
patch and the rebased commit, and pushes nothing. Once the maintainer approves, rerun with
\`--guardrails-approved <sha>\` naming that commit, which compares with its patches instead.

It then updates the description and pushes with a lease on the PR's last head; a failed push
restores the old description. A PR already on origin/main is left untouched. Wait for the checks
afterwards with pnpm pr:wait <n>.`;

interface PullRequest {
  number: number;
  url: string;
  state: string;
  isCrossRepository: boolean;
  baseRefName: string;
  headRefName: string;
  headRefOid: string;
  title: string;
  body: string;
}

interface Deps {
  runner: Runner;
  exists: (path: string) => boolean;
  read: (path: string) => string;
  cwd: string;
}

const lines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

const tail = (text: string, count = 40) =>
  text.trimEnd().split("\n").slice(-count).join("\n");

const gitPath = (runner: Runner, path: string, name: string) =>
  runner
    .text("git", [
      ...["-C", path, "rev-parse", "--path-format=absolute"],
      ...["--git-path", name],
    ])
    .trim();

const rebaseStates = ["rebase-merge", "rebase-apply"];

function worktreeWith(
  { runner, exists, read }: Deps,
  root: string,
  branch: string,
) {
  const ref = `refs/heads/${branch}`;
  const blocks = runner
    .text("git", ["-C", root, "worktree", "list", "--porcelain"])
    .trim()
    .split("\n\n");
  for (const block of blocks) {
    const entries = block.split("\n");
    const path = entries
      .find((entry) => entry.startsWith("worktree "))
      ?.slice("worktree ".length);
    if (path === undefined) continue;
    if (entries.includes(`branch ${ref}`)) return path;
    const missing = entries.some((entry) => entry.startsWith("prunable"));
    if (missing || !entries.includes("detached")) continue;
    const rebasing = rebaseStates.some((state) => {
      const file = gitPath(runner, path, `${state}/head-name`);
      return exists(file) && read(file).trim() === ref;
    });
    if (rebasing) return path;
  }
  return undefined;
}

async function openWorktree(pr: PullRequest, root: string, deps: Deps) {
  const { runner } = deps;
  const existing = worktreeWith(deps, root, pr.headRefName);
  if (existing) return existing;
  const path = join(root, ".claude", "worktrees", `pr-${String(pr.number)}`);
  if (deps.exists(path))
    throw new Error(`${path} exists but does not have ${pr.headRefName}.`);
  const local = await runner.run("git", [
    ...["-C", root, "show-ref", "--verify", "--quiet"],
    `refs/heads/${pr.headRefName}`,
  ]);
  runner.text(
    "git",
    local.status === 0
      ? ["-C", root, "worktree", "add", path, pr.headRefName]
      : [
          ...["-C", root, "worktree", "add", "--track", "-b", pr.headRefName],
          ...[path, `origin/${pr.headRefName}`],
        ],
  );
  return path;
}

function landedOnMain(
  runner: Runner,
  path: string,
  pr: PullRequest,
  subject: string,
) {
  return lines(
    runner.text("git", [
      ...["-C", path, "log", "--format=%h %s"],
      `${pr.headRefOid}..origin/main`,
    ]),
  ).find((line) => {
    const title = line.slice(line.indexOf(" ") + 1);
    return title !== subject && title.replace(/ \(#\d+\)$/, "") === subject;
  });
}

const conflictOutputLimit = 7000;

function conflictHunks(runner: Runner, path: string, file: string) {
  const hunks = runner
    .text("git", [
      ...["-C", path, "diff", "--cc", "--no-color", "--no-ext-diff"],
      ...["--no-textconv", "--", file],
    ])
    .split(/^(?=@@@)/m)
    .filter((part) => part.startsWith("@@@") && part.includes("\n++<<<<<<<"))
    .join("")
    .trimEnd();
  if (hunks) return { file, hunks };
  const status = runner
    .text("git", ["-C", path, "status", "--porcelain", "--", file])
    .slice(0, 2);
  return {
    file,
    note: `${file}: no conflict hunks, git status is ${status} (origin/main's side first)`,
  };
}

function fitHunks(
  conflicts: readonly ReturnType<typeof conflictHunks>[],
  room: number,
) {
  const headings = conflicts.map(({ file, hunks, note }) =>
    hunks === undefined
      ? note
      : `${file}: cut, ${String(hunks.length)} of ${String(hunks.length)} characters shown`,
  );
  let left = room - headings.join("\n\n").length - conflicts.length;
  if (left < 0)
    return "All hunks were cut: the names and commits above leave no room.";
  const shown = new Map<string, string>();
  const shortestFirst = conflicts
    .flatMap(({ file, hunks }) =>
      hunks === undefined ? [] : [{ file, hunks }],
    )
    .sort((a, b) => a.hunks.length - b.hunks.length);
  for (const [index, { file, hunks }] of shortestFirst.entries()) {
    const share = Math.floor(left / (shortestFirst.length - index));
    const part = hunks.slice(0, share);
    left -= part.length;
    shown.set(
      file,
      part === hunks
        ? `${file}:\n${part}`
        : `${file}: cut, ${String(part.length)} of ${String(hunks.length)} characters shown\n${part}`,
    );
  }
  return conflicts
    .map(({ file, note }) => shown.get(file) ?? note)
    .join("\n\n");
}

function conflictStop(runner: Runner, path: string, pr: PullRequest): Outcome {
  const git = (...args: string[]) => runner.text("git", ["-C", path, ...args]);
  const files = git("diff", "--name-only", "--diff-filter=U", "-z")
    .split("\0")
    .filter(Boolean);
  const applying = git("rev-parse", "REBASE_HEAD").trim();
  const commit = git("log", "-1", "--format=%h %s", applying).trim();
  const subject = commit.slice(commit.indexOf(" ") + 1);
  const landed = landedOnMain(runner, path, pr, subject);
  const onto = git("merge-base", "origin/main", "HEAD").trim();
  const base = git("merge-base", onto, applying).trim();
  const onMain = new Set(
    changedFiles(runner, base, onto).map((change) => change.path),
  );
  const merged = changedFiles(runner, base, applying)
    .map((change) => change.path)
    .filter((file) => onMain.has(file) && !files.includes(file));
  const commits = (file: string) => {
    const touched = lines(
      git("log", "--format=%h %s", `${base}..${onto}`, "--", file),
    );
    return (touched.length ? touched : ["none"])
      .map((line) => `\n  - ${line}`)
      .join("");
  };
  const before = [
    [
      `Rebase of ${pr.headRefName} stopped in ${path} applying ${commit}.`,
      ...(landed
        ? [
            `It already landed on origin/main as ${landed}: compare the two before resolving, and run git rebase --skip there if the branch has no work main lacks.`,
          ]
        : []),
    ].join("\n"),
    files.length
      ? `Conflicted files, each with the origin/main commits since the merge base that touched it:\n${files.map((file) => `- ${file}${commits(file)}`).join("\n")}`
      : "No conflicted files are left.",
    `Changed on both sides up to this commit and not in conflict now (merged cleanly, or already resolved), so check them for a semantic conflict:\n${merged.map((file) => `- ${file}`).join("\n") || "- none"}`,
  ];
  const after = [
    ...(files.length
      ? [`Read a cut hunk in full with git -C ${path} diff -- <file>.`]
      : []),
    `Resolve, git add, run git -c core.editor=true rebase --continue there, then pnpm pr:rebase ${String(pr.number)} again.`,
  ].join("\n");
  const room = conflictOutputLimit - [...before, "", after].join("\n\n").length;
  const hunks = files.length
    ? [
        fitHunks(
          files.map((file) => conflictHunks(runner, path, file)),
          room,
        ),
      ]
    : [];
  return { status: 1, stderr: [...before, ...hunks, after].join("\n\n") };
}

async function check(
  runner: Runner,
  path: string,
  args: string[],
): Promise<string | null> {
  const result = await runner.run("pnpm", ["--dir", path, ...args]);
  return result.status === 0
    ? null
    : `pnpm ${args[0] ?? ""} failed in ${path}; nothing was pushed.\n${tail(result.output)}`;
}

async function checkMetadata(
  runner: Runner,
  path: string,
  title: string,
  body: string,
) {
  const folder = mkdtempSync(join(tmpdir(), "bloom-pr-rebase-"));
  try {
    const bodyFile = join(folder, "body.md");
    writeFileSync(bodyFile, body);
    return await check(runner, path, [
      ...["commit:check", "origin/main", "HEAD"],
      ...["--body-file", bodyFile, "--title", title],
    ]);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function guardrailPatches(runner: Runner, path: string, commit: string) {
  const base = runner
    .text("git", ["-C", path, "merge-base", "origin/main", commit])
    .trim();
  const files = changedGuardrails(runner, changedFiles(runner, base, commit), [
    base,
    commit,
  ]);
  return new Map(
    files.map((file) => [
      file,
      runner.text("git", [
        ...["-C", path, "diff", "--binary", "--no-color", "--no-ext-diff"],
        ...["--no-textconv", "--no-renames", "-U3", base, commit, "--", file],
      ]),
    ]),
  );
}

const withoutPositions = (patch: string) =>
  patch
    .split("\n")
    .map((line) =>
      line
        .replace(/^@@ -\S+ \+\S+ @@.*$/, "@@")
        .replace(/^index [0-9a-f]+\.\.[0-9a-f]+/, "index"),
    )
    .join("\n");

function compareGuardrails(
  runner: Runner,
  path: string,
  [reference, rebased]: readonly [string, string],
) {
  const before = guardrailPatches(runner, path, reference);
  const after = guardrailPatches(runner, path, rebased);
  const changed = [...after].flatMap(([file, patch]) => {
    const old = before.get(file);
    if (old === undefined) return [{ file, patch, kind: "new" }];
    return withoutPositions(old) === withoutPositions(patch)
      ? []
      : [{ file, patch, kind: "changed" }];
  });
  const gone = [...before.keys()].filter((file) => !after.has(file));
  return { changed, gone, count: after.size };
}

function approvedCommit(runner: Runner, path: string, sha: string) {
  if (!/^[0-9a-f]{7,40}$/.test(sha))
    throw new Error(
      `--guardrails-approved needs the SHA of the commit the maintainer approved, not "${sha}".`,
    );
  try {
    return runner
      .text("git", ["-C", path, "rev-parse", "--verify", `${sha}^{commit}`])
      .trim();
  } catch {
    throw new Error(`--guardrails-approved ${sha} is not a commit here.`);
  }
}

function editBody(runner: Runner, pr: PullRequest, body: string) {
  runner.text("gh", ["pr", "edit", pr.url, "--body-file", "-"], body);
}

function pushFailure(
  runner: Runner,
  pr: PullRequest,
  output: string,
  unpushed: string | null,
) {
  const message = `Push of ${pr.headRefName} failed:\n${tail(output)}`;
  if (unpushed === null) return new Error(message);
  try {
    editBody(runner, pr, pr.body);
    return new Error(`${message}\nThe old description was restored.`);
  } catch (error) {
    return new Error(
      `${message}\nRestoring the old description failed too, so it names the unpushed commit ${unpushed}: ${failed(error).stderr ?? ""}`,
    );
  }
}

export async function prRebase(
  selector: string,
  deps: Deps,
  approvedSha?: string,
): Promise<Outcome> {
  const { runner } = deps;
  try {
    const pr = JSON.parse(
      runner.text("gh", [
        ...["pr", "view", selector, "--json"],
        "number,url,state,isCrossRepository,baseRefName,headRefName,headRefOid,title,body",
      ]),
    ) as PullRequest;
    if (pr.state !== "OPEN")
      throw new Error(`Pull request is not open: ${pr.url}`);
    if (pr.isCrossRepository)
      throw new Error(`${pr.url} comes from a fork; rebase it there.`);
    if (pr.baseRefName !== "main")
      throw new Error(
        `${pr.url}: its base is ${pr.baseRefName}, not main. Rebasing it on origin/main would replay that branch's commits; wait until its base is main.`,
      );

    const common = runner
      .text("git", [
        ...["-C", deps.cwd, "rev-parse", "--path-format=absolute"],
        "--git-common-dir",
      ])
      .trim();
    const root = dirname(resolve(common));
    runner.text("git", ["-C", root, "fetch", "origin"]);
    const path = await openWorktree(pr, root, deps);
    const approved =
      approvedSha === undefined
        ? undefined
        : approvedCommit(runner, path, approvedSha);

    if (rebaseStates.some((state) => deps.exists(gitPath(runner, path, state))))
      return conflictStop(runner, path, pr);
    if (runner.text("git", ["-C", path, "status", "--porcelain"]).trim())
      throw new Error(`${path} has uncommitted changes.`);

    const head = () =>
      runner.text("git", ["-C", path, "rev-parse", "HEAD"]).trim();
    const subjects = (range: string) =>
      lines(
        runner.text("git", [
          ...["-C", path, "log", "--reverse", "--format=%s", range],
        ]),
      );
    let added: string[] = [];
    const landed: string[] = [];
    if (head() !== pr.headRefOid) {
      added = subjects("origin/main..HEAD");
      const missing: string[] = [];
      for (const subject of subjects(`origin/main..${pr.headRefOid}`)) {
        if (added[0] === subject) {
          added.shift();
          continue;
        }
        const commit = landedOnMain(runner, path, pr, subject);
        if (commit) landed.push(commit);
        else missing.push(subject);
      }
      if (missing.length) {
        throw new Error(
          `${path} is at ${head()}, not the PR head ${pr.headRefOid}, and its commits differ from the PR's. Push or pull first. Missing here and on origin/main:\n${missing.map((subject) => `- ${subject}`).join("\n")}`,
        );
      }
    }

    const based = await runner.run("git", [
      ...["-C", path, "merge-base", "--is-ancestor"],
      ...["origin/main", "HEAD"],
    ]);
    if (based.status !== 0) {
      const rebase = await runner.run("git", [
        ...["-C", path, "rebase", "origin/main"],
      ]);
      if (rebase.status !== 0) return conflictStop(runner, path, pr);
    }
    const rebased = head();
    if (rebased === pr.headRefOid)
      return {
        status: 0,
        stdout: `${pr.url} is already on origin/main at ${rebased}; nothing pushed.`,
      };

    const evidence = evidenceRange(pr.body.split("\n"))
      ? withHeadCommit(pr.body, rebased, pr.url)
      : undefined;
    const problem =
      (await check(runner, path, ["verify"])) ??
      (await checkMetadata(runner, path, pr.title, evidence ?? pr.body));
    if (problem) return { status: 1, stderr: problem };

    const reference = approved ?? pr.headRefOid;
    const guardrails = compareGuardrails(runner, path, [reference, rebased]);
    if (guardrails.changed.length)
      return {
        status: 1,
        stderr: [
          `${pr.url}: rebased ${pr.headRefName} to ${rebased} in ${path} and pnpm verify passed, but nothing was pushed: guardrail approval needed.`,
          `Guardrail patches that differ from ${approved ? "the approved commit" : "the PR's head"} ${reference}:\n${guardrails.changed.map(({ file, kind }) => `- ${file} (${kind})`).join("\n")}`,
          ...guardrails.changed.map(({ patch }) => patch),
          `Once the maintainer approves these patches: pnpm pr:rebase ${String(pr.number)} --guardrails-approved ${rebased}`,
        ].join("\n\n"),
      };

    if (evidence) editBody(runner, pr, evidence);
    const push = await runner.run("git", [
      ...["-C", path, "push"],
      `--force-with-lease=refs/heads/${pr.headRefName}:${pr.headRefOid}`,
      ...["origin", `HEAD:refs/heads/${pr.headRefName}`],
    ]);
    if (push.status !== 0)
      throw pushFailure(runner, pr, push.output, evidence ? rebased : null);

    const report = [
      `${pr.url}: rebased ${pr.headRefName} from ${pr.headRefOid} to ${rebased} in ${path}; pnpm verify passed and the push succeeded.`,
    ];
    report.push(
      guardrails.count
        ? `guardrail patch unchanged${approved ? ` since approval of ${approved}` : ""}.`
        : "The PR changes no guardrail file.",
    );
    if (guardrails.gone.length)
      report.push(
        `Guardrail files the PR no longer changes:\n${guardrails.gone.map((file) => `- ${file}`).join("\n")}`,
      );
    if (landed.length)
      report.push(
        `Left out PR commits already landed on origin/main:\n${landed.map((commit) => `- ${commit}`).join("\n")}`,
      );
    if (added.length)
      report.push(
        `Also pushed commits the PR did not have:\n${added.map((subject) => `- ${subject}`).join("\n")}`,
      );
    report.push(
      evidence === undefined
        ? "The description has no ## Evidence section to refresh."
        : `Head commit set to ${rebased}.`,
    );
    report.push(`Next: pnpm pr:wait ${String(pr.number)} from ${path}.`);
    return { status: 0, stdout: report.join("\n") };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { "guardrails-approved": { type: "string" } },
    });
    const [selector, ...rest] = positionals;
    return !selector || rest.length
      ? failed(new Error(usage))
      : prRebase(
          selector,
          {
            runner: systemRunner,
            exists: existsSync,
            read: (path) => readFileSync(path, "utf8"),
            cwd: process.cwd(),
          },
          values["guardrails-approved"],
        );
  });
}
