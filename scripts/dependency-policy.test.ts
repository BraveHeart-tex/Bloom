import { execFile } from "node:child_process";
import {
  globSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { promisify } from "node:util";
import { describe, expect, test } from "vitest";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

/** The rows of the first Markdown table under `## <heading>`, header and divider dropped. */
function tableRows(markdown: string, heading: string): string[][] {
  const lines = markdown.split("\n");
  const start = lines.indexOf(`## ${heading}`);
  if (start === -1) throw new Error(`docs/dependencies.md has no ${heading}.`);
  const end = lines.findIndex((line, i) => i > start && line.startsWith("## "));
  return lines
    .slice(start + 1, end === -1 ? undefined : end)
    .filter((line) => line.startsWith("|"))
    .slice(2)
    .map((line) =>
      line
        .slice(1, -1)
        .split("|")
        .map((value) => value.trim()),
    );
}

/** Each `` `name` `` in a table cell; `root` names the root workspace. */
const names = (value: string) =>
  value
    .split(",")
    .map((name) => name.trim().replace(/^`(.*)`$/, "$1"))
    .filter((name) => name !== "");

/** Every recorded `package workspace` pair, with its purpose. */
function recordedPurposes(markdown: string) {
  const purposes = new Map<string, string>();
  for (const [packages = "", workspaces = "", purpose = ""] of tableRows(
    markdown,
    "Packages",
  )) {
    for (const name of names(packages)) {
      for (const workspace of names(workspaces)) {
        purposes.set(`${name} ${workspace}`, purpose);
      }
    }
  }
  return purposes;
}

/** The workspace's package.json files: the root and each `packages` glob of pnpm-workspace.yaml. */
function manifests(workspaceYaml: string) {
  const block = /^packages:\n((?: {2}- .*\n)+)/m.exec(workspaceYaml)?.[1];
  if (block === undefined)
    throw new Error("pnpm-workspace.yaml lists no packages.");
  const globs = [...block.matchAll(/- (.+)/g)].map(([, glob = ""]) => glob);
  return [
    "package.json",
    ...globs.flatMap((glob) => globSync(`${glob}/package.json`, { cwd: root })),
  ];
}

const dependencyFields = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;

/** The record's name for a manifest's workspace: `root`, or its package name. */
const workspaceName = (file: string, manifest: { name?: unknown }) =>
  file === "package.json" ? "root" : String(manifest.name);

/** Each direct dependency with no recorded purpose, as `package in workspace (manifest)`. */
function unrecorded(
  manifestFiles: readonly string[],
  readManifest: (path: string) => string,
  purposes: ReadonlyMap<string, string>,
) {
  const missing: string[] = [];
  for (const file of manifestFiles) {
    const manifest = JSON.parse(readManifest(file)) as Record<string, unknown>;
    const workspace = workspaceName(file, manifest);
    for (const field of dependencyFields) {
      const dependencies = (manifest[field] ?? {}) as Record<string, string>;
      for (const name of Object.keys(dependencies)) {
        if (dependencies[name]?.startsWith("workspace:")) continue;
        if (!purposes.get(`${name} ${workspace}`)) {
          missing.push(`${name} in ${workspace} (${file})`);
        }
      }
    }
  }
  return missing;
}

/** The advisories `audit.ignore` in pnpm-workspace.yaml exempts from `pnpm audit`. */
function auditIgnores(workspaceYaml: string) {
  const block = /^audit:\n((?: {2}.*\n)*)/m.exec(workspaceYaml)?.[1];
  if (block === undefined) return [];
  const list = /^ {2}ignore:\n((?: {4}- .*\n)*)/m.exec(block);
  if (list === null || block.replace(list[0], "") !== "") {
    throw new Error(
      "pnpm-workspace.yaml `audit` holds more than an `ignore` list of advisories.",
    );
  }
  return [...(list[1] ?? "").matchAll(/- (\S+)/g)].map(([, id = ""]) => id);
}

describe("dependency purposes", () => {
  const record = read("docs/dependencies.md");
  const files = manifests(read("pnpm-workspace.yaml"));

  test("every direct dependency of every workspace manifest has a recorded purpose", () => {
    expect(unrecorded(files, read, recordedPurposes(record))).toEqual([]);
  });

  test("every recorded package is a direct dependency of the workspaces it names", () => {
    const declared = new Set<string>();
    for (const file of files) {
      const manifest = JSON.parse(read(file)) as Record<string, unknown>;
      const workspace = workspaceName(file, manifest);
      for (const field of dependencyFields) {
        for (const name of Object.keys(manifest[field] ?? {})) {
          declared.add(`${name} ${workspace}`);
        }
      }
    }
    const stale = [...recordedPurposes(record).keys()].filter(
      (pair) => !declared.has(pair),
    );
    expect(stale).toEqual([]);
  });

  test("a dependency missing from the record, or recorded without a purpose, is reported", () => {
    const manifest = JSON.stringify({
      name: "@bloom/web",
      dependencies: { react: "catalog:", "left-pad": "catalog:" },
      devDependencies: { vite: "catalog:", "@bloom/domain": "workspace:*" },
    });
    const purposes = recordedPurposes(
      [
        "## Packages",
        "",
        "| Package | Workspace | Purpose |",
        "| --- | --- | --- |",
        "| `react` | `@bloom/web` | UI runtime |",
        "| `vite` | `@bloom/web` |  |",
      ].join("\n"),
    );
    expect(
      unrecorded(["apps/web/package.json"], () => manifest, purposes),
    ).toEqual([
      "left-pad in @bloom/web (apps/web/package.json)",
      "vite in @bloom/web (apps/web/package.json)",
    ]);
  });
});

describe("audit exceptions", () => {
  const workspaceYaml = read("pnpm-workspace.yaml");

  test("each ignored advisory is one GHSA with a justification in the record, and none is stale", () => {
    const ignored = auditIgnores(workspaceYaml);
    const justified = new Map(
      tableRows(read("docs/dependencies.md"), "Audit exceptions").map(
        ([advisory = "", , justification = ""]) => [
          names(advisory)[0] ?? "",
          justification,
        ],
      ),
    );
    for (const id of ignored) {
      expect(id).toMatch(/^GHSA-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/);
      expect(justified.get(id), `${id} justification`).toBeTruthy();
    }
    expect([...justified.keys()].sort()).toEqual([...ignored].sort());
  });

  test("an audit setting other than a list of advisories is refused", () => {
    expect(
      auditIgnores("audit:\n  ignore:\n    - GHSA-xvch-5gv4-984h\n"),
    ).toEqual(["GHSA-xvch-5gv4-984h"]);
    expect(() => auditIgnores("audit:\n  ignoreUnfixable: true\n")).toThrow();
  });

  test("no setting or flag mutes the scan globally or sets a severity floor", () => {
    expect(workspaceYaml).not.toMatch(
      /^\s*(auditConfig|auditLevel|ignoreUnfixable|ignoreCves)\b/m,
    );
    const workflow = read(".github/workflows/audit.yml");
    expect(workflow).toMatch(/run: pnpm audit$/m);
    expect(workflow).not.toMatch(
      /--(audit-level|ignore\b|ignore-unfixable|ignore-registry-errors|prod|production|dev|no-optional)/,
    );
  });
});

/**
 * Installs, offline, a temp workspace with the repository's pnpm-workspace.yaml plus `extra`
 * appended, whose one dependency is a local package with a `postinstall` script. Resolves to
 * the install's outcome and whether the script ran.
 */
async function installPostinstallFixture(extra = "") {
  const workspace = mkdtempSync(join(tmpdir(), "bloom-install-scripts-"));
  try {
    const fixture = join(workspace, "fixture");
    mkdirSync(fixture);
    writeFileSync(
      join(fixture, "package.json"),
      JSON.stringify({
        name: "bloom-postinstall-fixture",
        version: "1.0.0",
        scripts: {
          postinstall: `node -e "require('fs').writeFileSync('ran', '')"`,
        },
      }),
    );
    writeFileSync(
      join(workspace, "package.json"),
      JSON.stringify({
        name: "install-scripts-check",
        private: true,
        dependencies: { "bloom-postinstall-fixture": "file:./fixture" },
      }),
    );
    writeFileSync(
      join(workspace, "pnpm-workspace.yaml"),
      read("pnpm-workspace.yaml") + extra,
    );
    const outcome = await promisify(execFile)(
      "pnpm",
      ["install", "--offline", "--store-dir", join(workspace, "store")],
      { cwd: workspace },
    ).then(
      () => ({ code: 0, stderr: "" }),
      (error: unknown) => error as { code: number; stderr: string },
    );
    const ran = readdirSync(workspace, {
      recursive: true,
      encoding: "utf8",
    }).filter((path) => basename(path) === "ran");
    return { code: outcome.code, stderr: outcome.stderr, ran };
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}

describe("install scripts (spawns pnpm)", () => {
  test("a dependency with an unreviewed postinstall script fails install and runs nothing", async () => {
    const { code, stderr, ran } = await installPostinstallFixture();
    expect(code).toBe(1);
    expect(stderr).toContain("ERR_PNPM_IGNORED_BUILDS");
    expect(ran).toEqual([]);
  });

  test("control: once allowed in allowBuilds, the script runs and is seen", async () => {
    const { code, ran } = await installPostinstallFixture(
      '  "bloom-postinstall-fixture@file:fixture": true\n',
    );
    expect(code).toBe(0);
    expect(ran).not.toEqual([]);
  });
});
