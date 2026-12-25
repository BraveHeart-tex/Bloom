import { execFileSync, spawn } from "node:child_process";
import { constants } from "node:os";
import { basename, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { failed } from "./lib/cli.ts";
import { type Clock, systemClock } from "./lib/clock.ts";

export const usage = `Usage: node scripts/test-queue.ts <command> [arguments...]

Runs a heavy test command when no other local session runs one, and exits with its code.
pnpm test and pnpm test:browser go through it, and pnpm verify takes one turn for both. Sessions in
every worktree of the repository take turns in arrival order. While it waits, stderr names the
worktree and process ID of each session ahead. Start it once and leave it running: a restarted
command loses its place. With CI set, or inside a turn, the command runs at once.`;

const TURN = "BLOOM_TEST_QUEUE_TURN";
const POLL = 1_000;
const HEARTBEAT = 75_000;
const PROCESS_START_PRECISION = 1_000;
const SIGNALS = ["SIGHUP", "SIGINT", "SIGTERM"] as const;

export interface Session {
  env: NodeJS.ProcessEnv;
  pid: number;
  place: () => { file: string; worktree: string };
  processStart: (pid: number) => number | undefined;
  clock: Clock;
  progress: (line: string) => void;
}

interface Turn {
  waited: boolean;
  env: NodeJS.ProcessEnv;
}

interface Row {
  id: number;
  pid: number;
  worktree: string;
  joined: number;
}

function sessionsAhead(
  db: DatabaseSync,
  id: number | bigint,
  { processStart }: Session,
) {
  db.exec("BEGIN IMMEDIATE");
  const rows = db
    .prepare("SELECT * FROM sessions WHERE id < ? ORDER BY id")
    .all(id) as unknown as Row[];
  const ahead = rows.filter(({ id: other, pid, joined }) => {
    const start = processStart(pid);
    const alive =
      start !== undefined && start <= joined + PROCESS_START_PRECISION;
    if (!alive) db.prepare("DELETE FROM sessions WHERE id = ?").run(other);
    return alive;
  });
  db.exec("COMMIT");
  return ahead;
}

async function waitForTurn(
  db: DatabaseSync,
  id: number | bigint,
  session: Session,
) {
  const { clock } = session;
  const write = (line: string) => {
    session.progress(`[test-queue] ${line}`);
  };
  const started = clock.now();
  let summary = "";
  let lastHeartbeat = 0;
  for (;;) {
    const ahead = sessionsAhead(db, id, session);
    const elapsed = clock.now() - started;
    const seconds = `${String(Math.floor(elapsed / 1000))}s`;
    if (!ahead.length) {
      if (summary) write(`turn taken after ${seconds}`);
      return summary !== "";
    }
    const names = ahead.map(
      ({ worktree, pid }, index) =>
        `${worktree} (pid ${String(pid)}${index === 0 ? ", running" : ""})`,
    );
    const current = `waiting behind ${String(ahead.length)}: ${names.join(", ")}`;
    if (!summary)
      write(`${current}. Leave this running; restarting loses your place.`);
    else if (current !== summary) write(current);
    summary = current;
    if (elapsed - lastHeartbeat >= HEARTBEAT) {
      lastHeartbeat = elapsed;
      write(`${seconds} elapsed: ${current}`);
    }
    await clock.sleep(POLL);
  }
}

export async function withTurn<T>(
  work: (turn: Turn) => Promise<T>,
  session: Session = systemSession,
): Promise<T> {
  const { env, pid, clock } = session;
  if (env.CI || env[TURN]) return work({ waited: false, env });
  const { file, worktree } = session.place();
  const db = new DatabaseSync(file, { timeout: 10_000 });
  try {
    db.exec(
      "CREATE TABLE IF NOT EXISTS sessions (id INTEGER PRIMARY KEY, pid INTEGER NOT NULL, worktree TEXT NOT NULL, joined INTEGER NOT NULL)",
    );
    const { lastInsertRowid: id } = db
      .prepare("INSERT INTO sessions (pid, worktree, joined) VALUES (?, ?, ?)")
      .run(pid, worktree, clock.now());
    try {
      const waited = await waitForTurn(db, id, session);
      return await work({ waited, env: { ...env, [TURN]: String(pid) } });
    } finally {
      db.prepare("DELETE FROM sessions WHERE id = ?").run(id);
    }
  } finally {
    db.close();
  }
}

export function runCommand(
  command: string,
  args: readonly string[],
  env: NodeJS.ProcessEnv,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", env });
    let stopped = 0;
    const onSignal = (signal: NodeJS.Signals) => {
      stopped = 128 + constants.signals[signal];
      if (signal !== "SIGINT") child.kill(signal);
    };
    const release = () => {
      for (const signal of SIGNALS) process.off(signal, onSignal);
    };
    for (const signal of SIGNALS) process.on(signal, onSignal);
    child.once("error", (error) => {
      release();
      reject(error);
    });
    child.once("close", (status, signal) => {
      release();
      resolve(
        (status ?? 128 + (signal ? constants.signals[signal] : 0)) || stopped,
      );
    });
  });
}

function processStart(pid: number) {
  try {
    process.kill(pid, 0);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ESRCH") return undefined;
  }
  try {
    const started = execFileSync("ps", ["-o", "lstart=", "-p", String(pid)], {
      encoding: "utf8",
      env: { ...process.env, LC_ALL: "C", TZ: "UTC" },
      stdio: ["ignore", "pipe", "ignore"],
    });
    return Date.parse(`${started.trim()} UTC`) || 0;
  } catch {
    return 0;
  }
}

const gitPath = (flag: string) =>
  execFileSync("git", ["rev-parse", "--path-format=absolute", flag], {
    encoding: "utf8",
  }).trim();

const systemSession: Session = {
  env: process.env,
  pid: process.pid,
  place: () => ({
    file: join(gitPath("--git-common-dir"), "bloom-test-queue.db"),
    worktree: basename(gitPath("--show-toplevel")),
  }),
  processStart,
  clock: systemClock,
  progress: (line) => {
    console.error(line);
  },
};

if (import.meta.main) {
  const [command = "--help", ...args] = process.argv.slice(2);
  if (command === "--help" || command === "-h") {
    console.log(usage);
  } else {
    try {
      process.exitCode = await withTurn(({ env }) =>
        runCommand(command, args, env),
      );
    } catch (error) {
      const { status, stderr } = failed(error);
      console.error(stderr);
      process.exitCode = status;
    }
  }
}
