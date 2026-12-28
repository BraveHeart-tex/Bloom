import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { withApproval } from "./lib/lab-approval.ts";

const today = "7·A-Today-empty";
const calendar = "7·A-Calendar-empty";
const rejected = "7·B-Today-empty";
const registryFile = "apps/web/lab/registry.ts";
const domain = "packages/domain/index.ts";

let root = "";
let approvalCommit = "";

const git = (...args: string[]) =>
  execFileSync(
    "git",
    ["-c", "user.name=T", "-c", "user.email=t@example.com", ...args],
    { cwd: root, encoding: "utf8" },
  ).trim();

function write(file: string, content: string) {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), content);
}

const register = (...frames: string[]) => {
  write(registryFile, frames.map((id) => `"${id}": Screen,`).join("\n"));
};

const approve = (version: string, ...frames: string[]) => {
  write(
    "apps/web/lab/7/handoff.json",
    JSON.stringify({
      approval: { source: { kind: "commit", version } },
      frames: frames.map((id) => ({ id })),
    }),
  );
};

const compare = <T>(use: () => Promise<T>) => withApproval(root, "7", use);
const nothing = () => Promise.resolve();

beforeAll(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), "bloom-lab-approval-test-")));
  git("init", "-q", "-b", "work");
  write(".gitignore", "node_modules\n");
  write(domain, "approved");
  register(today, calendar, rejected);
  git("add", ".");
  git("commit", "-qm", "approved");
  approvalCommit = git("rev-parse", "HEAD");
  write("apps/web/node_modules/react/index.js", "react");
  mkdirSync(join(root, "apps/web/node_modules/@bloom"));
  symlinkSync(
    join(root, "packages/domain"),
    join(root, "apps/web/node_modules/@bloom/domain"),
  );
});

beforeEach(() => {
  write(domain, "built");
  register(today, calendar);
  approve(approvalCommit, today, calendar);
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

test("the approved tree has its own workspace code and the installed packages (spawns git)", async () => {
  const seen = await withApproval(root, "7", ({ tree, frames }) => {
    const modules = join(tree, "apps/web/node_modules");
    return Promise.resolve({
      frames,
      domain: readFileSync(join(modules, "@bloom/domain/index.ts"), "utf8"),
      react: realpathSync(join(modules, "react")),
    });
  });

  expect(seen).toEqual({
    frames: [today, calendar],
    domain: "approved",
    react: join(root, "apps/web/node_modules/react"),
  });
});

test("a frame missing from either side fails and is named (spawns git)", async () => {
  const added = "7·A-Settings-empty";
  register(today, added);

  await expect(compare(nothing)).rejects.toThrow(
    `${calendar}: missing from the working tree\n${added}: missing from the approval commit ${approvalCommit}`,
  );
});

test("a ticket with no lab frame left is refused (spawns git)", async () => {
  register();
  approve(approvalCommit);

  await expect(compare(nothing)).rejects.toThrow(
    "There is no lab frame of ticket 7 to compare",
  );
});

test("an approval commit that cannot be found is refused by name (spawns git)", async () => {
  const unknown = "b".repeat(40);
  approve(unknown, today);

  await expect(compare(nothing)).rejects.toThrow(
    `The approval commit ${unknown} is not in this repository`,
  );
});

test.each([
  ["a comparison", nothing],
  ["a failure", () => Promise.reject(new Error("cannot build"))],
])(
  "%s leaves the working tree and branch as they were (spawns git)",
  async (_, use) => {
    write("notes.txt", "uncommitted");
    git("add", registryFile);
    const state = () => [
      git("status", "--porcelain=v2", "--branch", "--untracked-files=all"),
      git("diff", "HEAD"),
      git("worktree", "list"),
      git("for-each-ref"),
      git("stash", "list"),
    ];
    const before = state();
    let approvedTree = "";

    await withApproval(root, "7", ({ tree }) => {
      approvedTree = tree;
      writeFileSync(join(tree, domain), "changed by the build");
      return use();
    }).catch(() => undefined);

    expect(approvedTree).not.toBe("");
    expect(existsSync(approvedTree)).toBe(false);
    expect(state()).toEqual(before);
    expect(readFileSync(join(root, domain), "utf8")).toBe("built");
  },
);
