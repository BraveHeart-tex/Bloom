import type { Runner } from "./runner.ts";

export const NET_SOURCE_LIMIT = 400;

const EXCLUDED = [
  /(^|\/)pnpm-lock\.yaml$/,
  /(^|\/)dist\//,
  /\.snap$/,
  /^scripts\/fixtures\//,
  /^apps\/api\/worker-configuration\.d\.ts$/,
];
const TEST = [
  /\.test\.tsx?$/,
  /(^|\/)test-support\//,
  /(^|\/)browser-tests\//,
  /^tests\//,
];

type Kind = "source" | "test" | "docs" | "excluded";

export interface ChangedFile {
  path: string;
  additions: number;
  deletions: number;
}

export function fileKind(path: string): Kind {
  if (EXCLUDED.some((pattern) => pattern.test(path))) return "excluded";
  if (TEST.some((pattern) => pattern.test(path))) return "test";
  if (path.endsWith(".md")) return "docs";
  return "source";
}

export function netSourceLines(files: readonly ChangedFile[]) {
  return files
    .filter(({ path }) => fileKind(path) === "source")
    .reduce((net, { additions, deletions }) => net + additions - deletions, 0);
}

export function changedFiles(
  runner: Runner,
  branch = "origin/main",
): ChangedFile[] {
  const base = runner.text("git", ["merge-base", branch, "HEAD"]).trim();
  const fields = runner
    .text("git", ["diff", "--numstat", "-z", "-M", base, "HEAD"])
    .split("\0");
  const lines = (count = "") => (count === "-" ? 0 : Number(count));
  const files: ChangedFile[] = [];
  for (let index = 0; fields[index]; index += 1) {
    const [additions, deletions, path] = (fields[index] ?? "").split("\t");
    const renamed = path ? undefined : fields[(index += 2)];
    files.push({
      path: renamed ?? path ?? "",
      additions: lines(additions),
      deletions: lines(deletions),
    });
  }
  return files;
}
