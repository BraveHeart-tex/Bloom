import { createHash } from "node:crypto";
import {
  copyFileSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { type Outcome, runCli } from "./lib/cli.ts";

const usage = `Usage: pnpm designs:check [--stage]

Verifies legacy export and static reference hashes from designs/*/manifest.json.
Historical approval hashes are provenance, not approvals of different export bytes.
--stage copies references to a unique temporary folder for design:check and frames:outline.
The command never executes exported scripts or writes into designs/.`;
const hash = /^[a-f0-9]{64}$/;
const localPath = /^(?:imports|references)\/[A-Za-z0-9-]+\.dc\.html$/;

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Expected an object");
  return value as Record<string, unknown>;
}

function field(
  value: Record<string, unknown>,
  key: string,
  pattern: RegExp,
): string {
  const text = value[key];
  if (typeof text !== "string" || !pattern.test(text))
    throw new Error(`Invalid ${key}`);
  return text;
}

function frames(value: unknown) {
  const manifest = record(value);
  if (
    manifest.schemaVersion !== 1 ||
    manifest.status !== "legacy-export" ||
    !Array.isArray(manifest.frames) ||
    !manifest.frames.length
  )
    throw new Error("Expected a version 1 legacy-export manifest with frames");
  return manifest.frames.map((entry: unknown) => {
    const frame = record(entry);
    field(frame, "historicalSHA256", hash);
    return {
      id: field(frame, "id", /^\d+·[A-Za-z0-9-]+$/),
      exportPath: field(frame, "exportPath", localPath),
      exportSHA256: field(frame, "exportSHA256", hash),
      referencePath: field(frame, "referencePath", localPath),
      referenceSHA256: field(frame, "referenceSHA256", hash),
    };
  });
}

function isStatic(html: string): boolean {
  if (
    /<(?:script|iframe|object|embed|link|base)\b|\son\w+\s*=|\bsrcdoc\s*=|@import\b/i.test(
      html,
    )
  )
    return false;
  for (const match of html.matchAll(
    /\b(?:src|href|action|formaction)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
  )) {
    const url = match[1] ?? match[2] ?? match[3] ?? "";
    if (
      !url.startsWith("#") &&
      !/^data:image\/(?:png|jpeg|webp);base64,/i.test(url)
    )
      return false;
  }
  for (const match of html.matchAll(/url\(\s*["']?([^)'"\s]+)["']?\s*\)/gi))
    if (
      !/^(?:#|data:(?:font\/woff2|image\/(?:png|jpeg|webp));base64,)/i.test(
        match[1] ?? "",
      )
    )
      return false;
  return true;
}

export function checkReferences(
  manifest: unknown,
  read: (path: string) => Buffer,
): string[] {
  try {
    return frames(manifest).flatMap((frame) => {
      const problems: string[] = [];
      for (const [name, path, expected] of [
        ["export", frame.exportPath, frame.exportSHA256],
        ["reference", frame.referencePath, frame.referenceSHA256],
      ] as const) {
        const actual = createHash("sha256").update(read(path)).digest("hex");
        if (actual !== expected)
          problems.push(`${frame.id}: ${name} hash mismatch`);
      }
      if (!isStatic(read(frame.referencePath).toString("utf8")))
        problems.push(
          `${frame.id}: reference is not self-contained static HTML`,
        );
      return problems;
    });
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }
}

function run(args: readonly string[]): Outcome {
  if (args.length && (args.length !== 1 || args[0] !== "--stage"))
    return { status: 1, stderr: usage };
  const paths = [...globSync("designs/*/manifest.json")].sort();
  if (!paths.length) return { status: 1, stderr: "No design manifests found" };
  const manifests = paths.map((path) => {
    const value: unknown = JSON.parse(readFileSync(path, "utf8"));
    return { folder: dirname(path), value };
  });
  const problems = manifests.flatMap(({ folder, value }) =>
    checkReferences(value, (path) => readFileSync(join(folder, path))).map(
      (problem) => `${folder}: ${problem}`,
    ),
  );
  if (problems.length) return { status: 1, stderr: problems.join("\n") };
  if (!args.length)
    return {
      status: 0,
      stdout: `${String(manifests.length)} design packages verified`,
    };
  const temporary = mkdtempSync(join(tmpdir(), "bloom-designs-"));
  const folders = manifests.map(({ folder, value }) => {
    const destination = join(temporary, basename(folder));
    mkdirSync(destination);
    for (const frame of frames(value))
      copyFileSync(
        join(folder, frame.referencePath),
        join(destination, basename(frame.referencePath)),
      );
    return destination;
  });
  return { status: 0, stdout: folders.join("\n") };
}

if (import.meta.main) await runCli(usage, run);
