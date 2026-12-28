import { execFileSync, spawn } from "node:child_process";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";

const root = join(import.meta.dirname, "..");

function startPhoneLab(): Promise<string> {
  const server = spawn(
    "pnpm",
    ["-s", "lab:phone", "127.0.0.1", "--port", "0"],
    {
      cwd: root,
      detached: true,
      env: { ...process.env, NO_COLOR: "1" },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  onTestFinished(() => {
    if (server.pid !== undefined && server.exitCode === null)
      process.kill(-server.pid);
  });
  return new Promise((resolve, reject) => {
    let output = "";
    server.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString();
      const url = /http:\/\/127\.0\.0\.1:\d+/.exec(output)?.[0];
      if (url !== undefined) resolve(url);
    });
    server.on("exit", () => {
      reject(new Error(`the lab did not start:\n${output}`));
    });
  });
}

test("the phone lab serves its page and no other workspace file (runs vite twice)", async () => {
  const url = await startPhoneLab();
  const status = async (path: string) => {
    // eslint-disable-next-line bloom/bounded-tests -- only a request to the started server shows what it refuses
    const response = await fetch(`${url}${path}`);
    return response.status;
  };
  expect(await status("/?ticket=428")).toBe(200);
  for (const path of [
    "/package.json",
    "/main.tsx",
    "/src/main.tsx",
    "/%2e%2e/%2e%2e/package.json",
    `/@fs${join(root, "package.json")}`,
  ]) {
    expect(await status(path), path).toBe(404);
  }
});

test("the lab's development server refuses the local network (runs vite)", () => {
  expect(() =>
    execFileSync("pnpm", ["-s", "lab", "--host"], {
      cwd: root,
      encoding: "utf8",
      stdio: "pipe",
      timeout: 6_000,
    }),
  ).toThrow("Use pnpm lab:phone");
});
