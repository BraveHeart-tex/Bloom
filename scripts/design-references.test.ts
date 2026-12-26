import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { checkReferences } from "./design-references.ts";

const raw = "downloaded export";
const reference =
  '<!doctype html><html lang="en"><head><title>Settings</title></head><body>Settings</body></html>';
const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const manifest = {
  schemaVersion: 1,
  status: "legacy-export",
  frames: [
    {
      id: "85·A-Settings",
      historicalSHA256:
        "175886f5906cfbb4e6354501b05880197c0e5e7c33ad2f250eec51fee1e4866f",
      exportPath: "imports/A-Settings.dc.html",
      exportSHA256: sha256(raw),
      referencePath: "references/A-Settings.dc.html",
      referenceSHA256: sha256(reference),
    },
  ],
};
const files = new Map([
  ["imports/A-Settings.dc.html", raw],
  ["references/A-Settings.dc.html", reference],
]);
const read = (path: string) => {
  const value = files.get(path);
  if (value === undefined) throw new Error(`Missing ${path}`);
  return Buffer.from(value);
};

test("rejects changed downloaded bytes without confusing the historical source hash with the export", () => {
  expect(checkReferences(manifest, read)).toEqual([]);
  expect(
    checkReferences(manifest, (path) =>
      Buffer.from(path.startsWith("imports/") ? "changed export" : read(path)),
    ),
  ).toContain("85·A-Settings: export hash mismatch");
});

test.each([
  '<script src="./support.js"></script>',
  '<button onclick="run()">Save</button>',
  '<link rel="stylesheet" href="./theme.css">',
  '<img src="https://example.invalid/picture.png">',
  '<style>@import "theme.css";</style>',
  "<style>body{background:url(./picture.png)}</style>",
])(
  "rejects active or externally dependent references even when their hash matches: %s",
  (markup) => {
    const html = reference.replace("Settings</body>", `${markup}</body>`);
    const changed = {
      ...manifest,
      frames: manifest.frames.map((frame) => ({
        ...frame,
        referenceSHA256: sha256(html),
      })),
    };
    expect(
      checkReferences(changed, (path) =>
        path.startsWith("references/") ? Buffer.from(html) : read(path),
      ),
    ).toContain("85·A-Settings: reference is not self-contained static HTML");
  },
);
