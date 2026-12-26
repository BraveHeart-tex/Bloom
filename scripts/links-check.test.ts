import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { linksCheck } from "./links-check.ts";

let shared = "";

beforeAll(() => {
  shared = realpathSync(mkdtempSync(join(tmpdir(), "bloom-links-check-")));
  execFileSync("git", ["init", "-q"], { cwd: shared });
});

afterAll(() => {
  rmSync(shared, { recursive: true, force: true });
});

function folder(files: Record<string, string>) {
  const root = mkdtempSync(join(shared, "root-"));
  for (const [file, content] of Object.entries(files)) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" });
  return { root, git };
}

function problems(files: Record<string, string>) {
  const { status, stderr = "" } = linksCheck(folder(files));
  const lines = stderr.split("\n").filter((line) => line.startsWith("  "));
  expect(status).toBe(lines.length ? 1 : 0);
  return lines.map((line) => line.trim());
}

const lines = (...text: string[]) => `${text.join("\n")}\n`;

test("passes links to files, directories and headings, new files included (spawns git)", () => {
  const repo = folder({
    "README.md": lines(
      "# Bloom",
      "[adr](docs/adr/) [adr](docs/adr) [code](src/a.ts#L3) [root](/docs/b.md)",
      '[titled](docs/b.md#deep "B") [angled](<docs/with space.md>)',
      "[encoded](docs/with%20space.md) [parens](docs/c_(d).md) [ref][r] [up](.)",
      "",
      "[r]: docs/b.md#deep",
    ),
    "docs/b.md": "## Deep\n\n[readme](../README.md#bloom) [here](#deep)\n",
    "docs/with space.md": "",
    "docs/c_(d).md": "",
    "docs/adr/0001.md": "",
    "src/a.ts": "",
  });

  expect(linksCheck(repo)).toEqual({
    status: 0,
    stdout: "Every relative link resolves: 12 links in 5 Markdown files.",
  });
});

test("fails a link to a missing, wrong-case or git-ignored path (spawns git)", () => {
  expect(
    problems({
      ".gitignore": "dist/\n",
      "README.md": lines(
        "[missing](docs/missing.md)",
        "",
        "[case](docs/guide.md) and [ignored](dist/out.md)",
        "[directory](docs/adr/) [outside](../other.md)",
      ),
      "docs/Guide.md": "",
      "dist/out.md": "",
    }),
  ).toEqual([
    "README.md:1 docs/missing.md: no such file or directory: docs/missing.md",
    "README.md:3 docs/guide.md: no such file or directory: docs/guide.md",
    "README.md:3 dist/out.md: no such file or directory: dist/out.md",
    "README.md:4 docs/adr/: no such file or directory: docs/adr/",
    "README.md:4 ../other.md: no such file or directory: ../other.md",
  ]);
});

test("fails a link to a tracked file deleted from the working tree (spawns git)", () => {
  const repo = folder({
    "README.md": "[gone](docs/gone.md)\n",
    "docs/gone.md": "",
  });
  repo.git("add", "-A");
  rmSync(join(repo.root, "docs/gone.md"));

  expect(linksCheck(repo).stderr).toContain(
    "  README.md:1 docs/gone.md: no such file or directory: docs/gone.md",
  );
});

test("fails a link to a missing heading in another file or its own (spawns git)", () => {
  expect(
    problems({
      "docs/a.md": lines(
        "# Present",
        "",
        "[other](b.md#absent)",
        "[own](#absent) [ok](#present)",
        "",
        "[ref]: b.md#gone",
      ),
      "docs/b.md": "# Here\n",
    }),
  ).toEqual([
    "docs/a.md:3 b.md#absent: no heading #absent in docs/b.md",
    "docs/a.md:4 #absent: no heading #absent in docs/a.md",
    "docs/a.md:6 b.md#gone: no heading #gone in docs/b.md",
  ]);
});

test("reads docs/, .agents/ and root Markdown only (spawns git)", () => {
  const broken = "[broken](missing.md)\n";

  expect(
    problems({
      "AGENTS.md": broken,
      ".agents/skills/x/SKILL.md": broken,
      "docs/deep/a.md": broken,
      "tests/README.md": broken,
      "docs/notes.txt": broken,
    }).map((problem) => problem.split(" ")[0]),
  ).toEqual([".agents/skills/x/SKILL.md:1", "AGENTS.md:1", "docs/deep/a.md:1"]);
});

test.for<[string, string[], string]>([
  ["punctuation", ["## Q1: What's new? (v1.2, a/b)"], "q1-whats-new-v12-ab"],
  [
    "removed characters between spaces",
    ["## Ovulation & fertile"],
    "ovulation--fertile",
  ],
  [
    "a dash and typographic quotes",
    ["## What “auth” – means"],
    "what-auth--means",
  ],
  ["non-ASCII letters", ["## Žluťoučký Été"], "žluťoučký-été"],
  [
    "inline code",
    ["## Run `pnpm verify:mode` for `/to_x`"],
    "run-pnpm-verifymode-for-to_x",
  ],
  [
    "markup inside inline code",
    ["## The `[a](b) _c_ <d>` form"],
    "the-ab-_c_-d-form",
  ],
  [
    "a link",
    ["## See [ADR 0010](https://example.com/adr_x) first"],
    "see-adr-0010-first",
  ],
  [
    "emphasis and snake case",
    ["## _Very_ **bold** snake_case"],
    "very-bold-snake_case",
  ],
  ["closing hashes", ["## Closed ##"], "closed"],
  ["a repeated heading", ["## Same", "## Same", "## Same"], "same-2"],
  ["a repeat that meets an explicit suffix", ["## A", "## A 1", "## A"], "a-2"],
  ["an underlined heading", ["Under line", "---"], "under-line"],
])("anchors %s as GitHub does (spawns git)", ([, headings, anchor]) => {
  expect(
    problems({
      "README.md": lines(...headings, "", `[x](#${anchor}) [y](#absent)`),
    }),
  ).toEqual([expect.stringContaining("no heading #absent in README.md")]);
});

test("ignores headings that GitHub does not render (spawns git)", () => {
  expect(
    problems({
      "README.md": lines(
        "---",
        "name: front",
        "---",
        "",
        "```md",
        "## Fenced",
        "```",
        "<!--",
        "## Commented",
        "-->",
        "- item",
        "---",
        "",
        "[a](#name-front) [b](#fenced) [c](#commented) [d](#item)",
      ),
    }),
  ).toHaveLength(4);
});

test("ignores code, comments, schemes, escapes and template placeholders (spawns git)", () => {
  expect(
    problems({
      "README.md": lines(
        "```md",
        "[fenced](gone.md)",
        "```",
        "",
        "- item",
        "",
        "  ~~~~",
        "  [nested](gone.md)",
        "  ~~~",
        "  [still fenced](gone.md)",
        "  ~~~~",
        "",
        "`[span](gone.md)` and ``[a `tick`](gone.md)`` and `[two",
        "lines](gone.md)`",
        "",
        "<!-- [comment](gone.md) -->",
        "[web](https://example.com/gone.md#x) [mail](mailto:a@example.com)",
        "[host](//example.com/gone.md) \\[escaped](gone.md)",
        "[page]({{page link}}) [canvas]({{url}}#artboard) [file](docs/{{file}}.md)",
        "[^1]: gone.md",
        "",
        "[checked](last.md)",
      ),
    }),
  ).toEqual([expect.stringContaining("no such file or directory: last.md")]);
});

test("still checks links beside code spans and stray backticks (spawns git)", () => {
  expect(
    problems({
      "README.md": lines(
        "A stray ` tick in one paragraph.",
        "",
        "[after](one.md) then ` another",
        "",
        "[`code` label](two.md)",
        "[![image](three.png)](four.md)",
        "- a ` tick",
        "- [item](five.md) `",
      ),
    }).map((problem) => problem.split(":")[1]),
  ).toEqual(["3 one.md", "5 two.md", "6 three.png", "6 four.md", "8 five.md"]);
});

test("checks local design specifications and frame links (spawns git)", () => {
  expect(
    problems({
      "designs/85-settings/README.md": "[frame](references/missing.dc.html)\n",
    }),
  ).toEqual([
    "designs/85-settings/README.md:1 references/missing.dc.html: no such file or directory: designs/85-settings/references/missing.dc.html",
  ]);
});
