import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "vitest";
import type { Session } from "../test-queue.ts";

export function fakeQueue(t: TestContext) {
  const folder = mkdtempSync(join(tmpdir(), "bloom-test-queue-"));
  t.onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  let now = 1_000_000;
  const starts = new Map<number, number>();
  const clock = {
    now: () => now,
    sleep: (ms: number) =>
      new Promise<void>((resolve) => {
        setImmediate(() => {
          now += ms;
          resolve();
        });
      }),
  };
  const session = (pid: number, env: NodeJS.ProcessEnv = {}) => {
    starts.set(pid, now);
    const lines: string[] = [];
    const joining: Session = {
      env,
      pid,
      place: () => ({
        file: join(folder, "queue.db"),
        worktree: `issue-${String(pid)}`,
      }),
      processStart: (other) => starts.get(other),
      clock,
      progress: (line) => lines.push(line),
    };
    return { session: joining, lines };
  };
  return {
    clock,
    session,
    exit: (pid: number) => starts.delete(pid),
    reuse: (pid: number) => starts.set(pid, now + 60_000),
  };
}

export function gate() {
  const { promise, resolve } = Promise.withResolvers<undefined>();
  return {
    opened: promise,
    open: () => {
      resolve(undefined);
    },
  };
}
