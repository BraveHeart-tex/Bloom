import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type TestContext, vi } from "vitest";
import { withTurn } from "./test-queue.ts";
import { fakeQueue, gate } from "./test-support/fake-queue.ts";

async function pass(clock: { sleep(ms: number): Promise<void> }, ms: number) {
  for (let left = ms; left > 0; left -= 1_000) await clock.sleep(1_000);
}

test("one session at a time holds the turn, in arrival order", async (t) => {
  const { clock, session } = fakeQueue(t);
  const log: string[] = [];

  await Promise.all(
    [30, 10, 20].map((pid) =>
      withTurn(async () => {
        log.push(`start ${String(pid)}`);
        await pass(clock, 5_000);
        log.push(`end ${String(pid)}`);
      }, session(pid).session),
    ),
  );

  expect(log).toEqual([
    "start 30",
    "end 30",
    "start 10",
    "end 10",
    "start 20",
    "end 20",
  ]);
});

test("a session whose tests throw gives up its turn", async (t) => {
  const { session } = fakeQueue(t);

  await expect(
    withTurn(() => Promise.reject(new Error("broken")), session(1).session),
  ).rejects.toThrow("broken");

  const next = session(2);
  expect(
    await withTurn(({ waited }) => Promise.resolve(waited), next.session),
  ).toBe(false);
  expect(next.lines).toEqual([]);
});

test.for(["exit", "reuse"] as const)(
  "the next session gets the turn after the holder's process is gone (%s of its pid)",
  async (gone, t) => {
    const queue = fakeQueue(t);
    const never = gate();
    void withTurn(() => never.opened, queue.session(1).session);
    const next = withTurn(
      ({ waited }) => Promise.resolve(waited),
      queue.session(2).session,
    );
    await pass(queue.clock, 3_000);

    queue[gone](1);

    expect(await next).toBe(true);
  },
);

test("a waiting session prints one line per queue event, naming each session ahead", async (t) => {
  const { clock, session } = fakeQueue(t);
  const first = gate();
  const second = gate();
  const running = [
    withTurn(() => first.opened, session(1).session),
    withTurn(() => second.opened, session(2).session),
  ];
  const { session: waiting, lines } = session(3);
  const last = withTurn(() => Promise.resolve(), waiting);
  await pass(clock, 5_000);
  expect(lines).toEqual([
    "[test-queue] waiting behind 2: issue-1 (pid 1, running), issue-2 (pid 2). Leave this running; restarting loses your place.",
  ]);

  first.open();
  await pass(clock, 5_000);
  expect(lines.slice(1)).toEqual([
    "[test-queue] waiting behind 1: issue-2 (pid 2, running)",
  ]);

  second.open();
  await Promise.all([...running, last]);
  expect(lines.slice(2)).toEqual([
    expect.stringMatching(/^\[test-queue\] turn taken after \d+s$/),
  ]);
});

test("a waiting session prints a heartbeat every 75 s while nothing changes", async (t) => {
  const { session } = fakeQueue(t);
  const holder = gate();
  const running = withTurn(() => holder.opened, session(1).session);
  const { session: waiting, lines } = session(2);
  const progress = (line: string) => {
    lines.push(line);
    if (lines.length === 3) holder.open();
  };

  await withTurn(() => Promise.resolve(), { ...waiting, progress });
  await running;

  expect(lines.slice(1, 3)).toEqual([
    "[test-queue] 75s elapsed: waiting behind 1: issue-1 (pid 1, running)",
    "[test-queue] 150s elapsed: waiting behind 1: issue-1 (pid 1, running)",
  ]);
});

test("a command started inside a turn does not wait for it", async (t) => {
  const { session } = fakeQueue(t);

  const waited = await withTurn(
    ({ env }) =>
      withTurn(
        (nested) => Promise.resolve(nested.waited),
        session(2, env).session,
      ),
    session(1).session,
  );

  expect(waited).toBe(false);
});

test("with CI set, a session neither opens the queue nor waits", async (t) => {
  const { session } = fakeQueue(t);
  const place = vi.fn(session(1).session.place);

  const waited = await withTurn((turn) => Promise.resolve(turn.waited), {
    ...session(1, { CI: "true" }).session,
    place,
  });

  expect(waited).toBe(false);
  expect(place).not.toHaveBeenCalled();
});

test.each([
  ["", 4],
  ["true", undefined],
])("with CI=%j, Vitest's worker limit is %s", async (ci, limit) => {
  vi.stubEnv("CI", ci);
  vi.resetModules();
  try {
    const { default: config } = await import("../vitest.config.ts");
    expect(config.test?.maxWorkers).toBe(limit);
  } finally {
    vi.unstubAllEnvs();
  }
});

const script = fileURLToPath(new URL("test-queue.ts", import.meta.url));

function repository(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "bloom-test-queue-"));
  t.onTestFinished(() => {
    rmSync(cwd, { recursive: true, force: true });
  });
  execFileSync("git", ["init", "-q", cwd]);
  return { cwd, env: { PATH: process.env.PATH } };
}

test("runs the command with its arguments and exits with its code (spawns git and node)", (t) => {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [
      script,
      process.execPath,
      "-e",
      "console.log(process.argv.slice(1).join()); process.exit(3)",
      "--",
      "--project",
      "app",
      "--help",
    ],
    { ...repository(t), encoding: "utf8" },
  );

  expect({ status, stdout, stderr }).toEqual({
    status: 3,
    stdout: "--project,app,--help\n",
    stderr: "",
  });
});

test.for([
  ["SIGTERM", 143],
  ["SIGHUP", 129],
] as const)(
  "%s stops the running command before the turn ends (spawns git and node)",
  async ([signal, code], t) => {
    const command = `
      process.on("${signal}", () => {
        console.log("stopped");
        process.exit(0);
      });
      process.stdin.resume().on("end", () => process.exit(1));
      console.log("ready");
    `;
    const queue = spawn(
      process.execPath,
      [script, process.execPath, "-e", command],
      { ...repository(t), stdio: ["pipe", "pipe", "inherit"] },
    );
    t.onTestFinished(() => {
      queue.stdin.destroy();
    });
    let output = "";
    queue.stdout.setEncoding("utf8").on("data", (text: string) => {
      output += text;
    });
    queue.once("exit", () => queue.stdin.end());
    await once(queue.stdout, "data");

    queue.kill(signal);

    expect(await once(queue, "close")).toEqual([code, null]);
    expect(output).toBe("ready\nstopped\n");
  },
);
