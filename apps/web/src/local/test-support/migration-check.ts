export type MigrationFiles = Readonly<Record<string, string>>;

export interface Fixture {
  readonly version: number;
  readonly stores: Readonly<Record<string, readonly object[]>>;
}

interface ReleasedVersion {
  readonly version: number;
  readonly sha256: string;
}

const prefix = "../migrations/";

export const migrationFiles: MigrationFiles = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>(
      [
        "../migrations/v*.ts",
        "../migrations/released.json",
        "../migrations/fixtures/*.json",
      ],
      { query: "?raw", import: "default", eager: true },
    ),
  ).map(([path, text]) => [path.slice(prefix.length), text]),
);

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function isReleasedVersion(entry: unknown): entry is ReleasedVersion {
  if (typeof entry !== "object" || entry === null) {
    return false;
  }
  const { version, sha256: hash } = entry as Partial<ReleasedVersion>;
  return Number.isInteger(version) && typeof hash === "string";
}

function releasedVersions(files: MigrationFiles): ReleasedVersion[] | string {
  const parsed = JSON.parse(files["released.json"] ?? "null") as unknown;
  if (!Array.isArray(parsed) || !parsed.every(isReleasedVersion)) {
    return "released.json must be a list of { version, sha256 } entries";
  }
  return parsed;
}

function fixtureVersion(text: string): unknown {
  return (JSON.parse(text) as Partial<Fixture>).version;
}

const moduleReference =
  /\b(?:import|export)\s*(type\b)?[^;"'`]*?\bfrom\s*["']([^"']+)["']|\bimport\s*\(?\s*["']([^"']+)["']/g;

function valueImports(source: string): string[] {
  return Array.from(source.matchAll(moduleReference)).flatMap(
    ([, typeOnly, from, bare]) =>
      typeOnly === undefined ? [from ?? bare ?? ""] : [],
  );
}

function versionProblems(versions: readonly number[]): string[] {
  return versions.flatMap((version, index) => {
    const previous = versions[index - 1];
    if (!Number.isInteger(version) || version < 1) {
      return [`version ${String(version)} must be a positive integer`];
    }
    return previous !== undefined && version <= previous
      ? [
          `version ${String(version)} must be greater than version ${String(previous)}`,
        ]
      : [];
  });
}

async function releasedProblems(
  versions: readonly number[],
  { version, sha256: recorded }: ReleasedVersion,
  index: number,
  files: MigrationFiles,
): Promise<string[]> {
  const name = `v${String(version)}`;
  const problems: string[] = [];
  if (versions[index] !== version) {
    problems.push(
      `released version ${String(version)} must be declared version ${String(versions[index] ?? "none")}, the oldest declared versions are released first`,
    );
  }
  const fixture = files[`fixtures/${name}.json`];
  if (fixture === undefined) {
    problems.push(
      `released version ${String(version)} has no fixture fixtures/${name}.json`,
    );
  } else if (fixtureVersion(fixture) !== version) {
    problems.push(
      `fixtures/${name}.json must declare version ${String(version)}`,
    );
  }
  const source = files[`${name}.ts`];
  if (source === undefined) {
    problems.push(
      `released version ${String(version)} has no migration file ${name}.ts`,
    );
  } else {
    for (const specifier of valueImports(source)) {
      problems.push(
        `released migration ${name}.ts imports ${specifier}; a released migration is self-contained and imports only types`,
      );
    }
    const actual = await sha256(source);
    if (actual !== recorded) {
      problems.push(
        `released migration ${name}.ts differs from its recorded sha256 ${recorded} (now ${actual}); a released migration never changes`,
      );
    }
  }
  return problems;
}

export async function migrationProblems(
  versions: readonly number[],
  files: MigrationFiles,
): Promise<string[]> {
  const released = releasedVersions(files);
  if (typeof released === "string") {
    return [...versionProblems(versions), released];
  }
  const perRelease = await Promise.all(
    released.map((entry, index) =>
      releasedProblems(versions, entry, index, files),
    ),
  );
  return [...versionProblems(versions), ...perRelease.flat()];
}

export function releasedFixtures(files: MigrationFiles): Fixture[] {
  const released = releasedVersions(files);
  if (typeof released === "string") {
    return [];
  }
  return released.flatMap(({ version }) => {
    const text = files[`fixtures/v${String(version)}.json`];
    return text === undefined ? [] : [JSON.parse(text) as Fixture];
  });
}
