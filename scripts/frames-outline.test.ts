import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, onTestFinished, test } from "vitest";

test("frames:outline refuses a folder without frames by name (spawns node)", () => {
  const dir = mkdtempSync(join(tmpdir(), "bloom-outline-test-"));
  onTestFinished(() => {
    rmSync(dir, { recursive: true });
  });
  writeFileSync(join(dir, "A-Today.html"), "<p>Not a frame</p>");

  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [
      fileURLToPath(
        new URL("../apps/web/browser-tests/frames-outline.ts", import.meta.url),
      ),
      dir,
    ],
    { encoding: "utf8", env: { PATH: "" } },
  );

  expect({ status, stdout, stderr }).toEqual({
    status: 1,
    stdout: "",
    stderr: `No .dc.html frame in ${dir}\n`,
  });
});
