import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

type Command = "git" | "gh" | "pnpm";

export interface Result {
  status: number;
  output: string;
}

export interface Runner {
  text(command: Command, args: readonly string[], input?: string): string;
  bytes(command: Command, args: readonly string[]): Uint8Array;
  start(command: Command, args: readonly string[]): Process;
  run(
    command: Command,
    args: readonly string[],
    signal?: AbortSignal,
    env?: Readonly<Record<string, string>>,
  ): Promise<Result>;
}

export interface Process {
  onOutput(listener: () => void): void;
  onClose(listener: () => void): void;
  kill(): void;
}

const gh = fileURLToPath(new URL("../gh.sh", import.meta.url));
const executable = (command: Command) => (command === "gh" ? gh : command);

function failure(
  command: Command,
  args: readonly string[],
  error: unknown,
): Error {
  const stderr =
    error && typeof error === "object" && "stderr" in error
      ? String(error.stderr).trim()
      : String(error);
  return new Error(
    `${command} ${args.slice(0, 2).join(" ")} failed: ${stderr}`,
  );
}

export const commandRunner = (cwd?: string): Runner => ({
  text(command, args, input) {
    try {
      return execFileSync(executable(command), args, {
        cwd,
        encoding: "utf8",
        maxBuffer: 64 << 20,
        stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
        ...(input === undefined ? {} : { input }),
      });
    } catch (error) {
      throw failure(command, args, error);
    }
  },
  bytes(command, args) {
    try {
      return execFileSync(executable(command), args, {
        cwd,
        maxBuffer: 64 << 20,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (error) {
      throw failure(command, args, error);
    }
  },
  start(command, args) {
    const child = spawn(executable(command), args, {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return {
      onOutput(listener) {
        child.stdout.on("data", listener);
        child.stderr.on("data", listener);
      },
      onClose(listener) {
        child.on("close", listener);
      },
      kill() {
        child.kill();
      },
    };
  },
  run(command, args, signal, env) {
    return new Promise((resolve, reject) => {
      const child = spawn(executable(command), args, {
        cwd,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, ...env, FORCE_COLOR: "0", NO_COLOR: "1" },
        detached: true,
      });
      const stopProcessGroup = () => {
        if (child.pid !== undefined) process.kill(-child.pid, "SIGTERM");
      };
      signal?.addEventListener("abort", stopProcessGroup, { once: true });
      const chunks: Buffer[] = [];
      child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
      child.stderr.on("data", (chunk: Buffer) => chunks.push(chunk));
      child.on("error", (error) => {
        signal?.removeEventListener("abort", stopProcessGroup);
        reject(failure(command, args, error));
      });
      child.on("close", (code, killed) => {
        signal?.removeEventListener("abort", stopProcessGroup);
        resolve({
          status: code ?? (killed ? 128 : 1),
          output: Buffer.concat(chunks).toString("utf8"),
        });
      });
    });
  },
});

export const systemRunner = commandRunner();
