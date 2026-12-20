import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

/** The commands recipes run. `gh` always goes through scripts/gh.sh. */
type Command = "git" | "gh";

/**
 * Runs `git` and `gh` for a recipe. Recipes take one so tests can pass a fake that never touches
 * the network or the real repository.
 */
export interface Runner {
  /** Runs a command and returns its stdout as text, throwing an actionable Error on failure. */
  text(command: Command, args: readonly string[], input?: string): string;
  /** Runs a command and returns its raw stdout, such as a downloaded attachment. */
  bytes(command: Command, args: readonly string[]): Uint8Array;
  /** Starts a long-running command, such as `gh event listen`, whose output only signals. */
  start(command: Command, args: readonly string[]): Process;
}

/** A started command: each chunk of stdout or stderr calls `onOutput`; exit calls `onClose`. */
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

/** The real runner, running commands in `cwd`, the current directory by default. */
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
});

/** The real runner in the current directory. */
export const systemRunner = commandRunner();
