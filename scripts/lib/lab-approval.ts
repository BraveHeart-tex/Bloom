import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { commandRunner } from "./runner.ts";
import { frameId } from "./ticket.ts";

interface Handoff {
  approval: { source: { kind: string; version: string } };
  frames: { id: string }[];
}

export interface Approval {
  commit: string;
  tree: string;
  frames: string[];
}

const registryFile = "apps/web/lab/registry.ts";

export const registeredFrames = (registry: string, ticket: string) =>
  [...registry.matchAll(/"([^"\n]+)"\s*:/g)]
    .map(([, key = ""]) => key)
    .filter(
      (key) => key.startsWith(`${ticket}·`) && key.match(frameId)?.[0] === key,
    );

function readHandoff(root: string, ticket: string) {
  const file = `apps/web/lab/${ticket}/handoff.json`;
  if (!existsSync(join(root, file)))
    throw new Error(
      `There is no ${file}, which names the approval commit of ticket ${ticket}.`,
    );
  const { approval, frames } = JSON.parse(
    readFileSync(join(root, file), "utf8"),
  ) as Handoff;
  const { kind, version: commit } = approval.source;
  if (kind !== "commit" || !/^[0-9a-f]{40}$/.test(commit))
    throw new Error(
      `${file} names the ${kind} "${commit}", not the full SHA of an approval commit.`,
    );
  return { commit, approved: frames.map(({ id }) => id) };
}

function entriesOf(modules: string) {
  if (!existsSync(modules)) return [];
  return readdirSync(modules)
    .filter((name) => !name.startsWith("."))
    .flatMap((name) =>
      name.startsWith("@")
        ? readdirSync(join(modules, name)).map((part) => join(name, part))
        : [name],
    );
}

function linkInstalledPackages(root: string, tree: string) {
  const packages = join(tree, "packages");
  const workspaces = [
    "",
    "apps/web",
    ...(existsSync(packages) ? readdirSync(packages) : []).map((name) =>
      join("packages", name),
    ),
  ];
  for (const workspace of workspaces) {
    const modules = join(workspace, "node_modules");
    for (const name of entriesOf(join(root, modules))) {
      const installed = realpathSync(join(root, modules, name));
      const inRoot = relative(realpathSync(root), installed);
      const isWorkspace = /^(?:apps|packages)\/[^/]+$/.test(inRoot);
      const link = join(tree, modules, name);
      mkdirSync(dirname(link), { recursive: true });
      symlinkSync(isWorkspace ? join(tree, inRoot) : installed, link);
    }
  }
}

function pairFrames(
  root: string,
  ticket: string,
  {
    commit,
    tree,
    approved,
  }: { commit: string; tree: string; approved: string[] },
) {
  const inLab = (folder: string) =>
    registeredFrames(readFileSync(join(folder, registryFile), "utf8"), ticket);
  const [before, now] = [inLab(tree), inLab(root)];
  const frames = [...new Set([...approved, ...now])];
  if (!frames.length)
    throw new Error(`There is no lab frame of ticket ${ticket} to compare.`);
  const missing = frames.flatMap((frame) => [
    ...(before.includes(frame)
      ? []
      : [`${frame}: missing from the approval commit ${commit}`]),
    ...(now.includes(frame) ? [] : [`${frame}: missing from the working tree`]),
  ]);
  if (missing.length) throw new Error(missing.join("\n"));
  return frames;
}

export async function withApproval<T>(
  root: string,
  ticket: string,
  use: (approval: Approval) => Promise<T>,
): Promise<T> {
  const { commit, approved } = readHandoff(root, ticket);
  const runner = commandRunner(root);
  try {
    runner.text("git", ["cat-file", "-e", `${commit}^{commit}`]);
  } catch {
    throw new Error(
      `The approval commit ${commit} is not in this repository. Fetch it with: git fetch origin ${commit}`,
    );
  }
  const folder = realpathSync(mkdtempSync(join(tmpdir(), "bloom-approval-")));
  try {
    const tree = join(folder, "tree");
    const archive = join(folder, "tree.tar");
    mkdirSync(tree);
    runner.text("git", ["archive", "--output", archive, commit]);
    runner.text("tar", ["-xf", archive, "-C", tree]);
    const frames = pairFrames(root, ticket, { commit, tree, approved });
    linkInstalledPackages(root, tree);
    return await use({ commit, tree, frames });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
