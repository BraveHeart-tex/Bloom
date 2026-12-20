import type { Process, Runner } from "../lib/runner.ts";

type Command = Parameters<Runner["text"]>[0];

/** A reply to a matched call: its stdout, an Error to throw, or a function of the call. */
type Reply =
  string | Uint8Array | Error | ((call: Call) => string | Uint8Array);

interface Call {
  command: Command;
  args: readonly string[];
  input: string | undefined;
  /** `command` and `args` joined by spaces, for matching and assertions. */
  line: string;
}

/** A scripted `gh event listen`: the test emits output and closes it. */
export interface FakeProcess extends Process {
  args: readonly string[];
  emit(): void;
  close(): void;
  killed: boolean;
}

/**
 * A Runner that answers each call from `routes`, the first whose text occurs in the call's line,
 * and records every call. An unmatched call throws, so a test names every command it allows.
 */
export function fakeRunner(routes: [match: string, reply: Reply][]) {
  const calls: Call[] = [];
  const started: FakeProcess[] = [];
  const answer = (
    command: Command,
    args: readonly string[],
    input?: string,
  ) => {
    const call = { command, args, input, line: [command, ...args].join(" ") };
    calls.push(call);
    const route = routes.find(([match]) => call.line.includes(match));
    if (!route) throw new Error(`Unexpected call: ${call.line.slice(0, 200)}`);
    const reply = typeof route[1] === "function" ? route[1](call) : route[1];
    if (reply instanceof Error) throw reply;
    return reply;
  };
  const runner: Runner = {
    text(command, args, input) {
      const reply = answer(command, args, input);
      return typeof reply === "string"
        ? reply
        : new TextDecoder().decode(reply);
    },
    bytes(command, args) {
      const reply = answer(command, args);
      return typeof reply === "string"
        ? new TextEncoder().encode(reply)
        : reply;
    },
    start(command, args) {
      calls.push({
        command,
        args,
        input: undefined,
        line: [command, ...args].join(" "),
      });
      const output: (() => void)[] = [];
      const closed: (() => void)[] = [];
      const process: FakeProcess = {
        args,
        killed: false,
        onOutput: (listener) => output.push(listener),
        onClose: (listener) => closed.push(listener),
        emit: () => {
          for (const listener of output) listener();
        },
        close: () => {
          for (const listener of closed) listener();
        },
        kill: () => {
          process.killed = true;
        },
      };
      started.push(process);
      return process;
    },
  };
  return { runner, calls, started };
}

/** Routes that answer every Bloom Project call, with the issue already on the Project. */
export const projectRoutes: [string, Reply][] = [
  [
    "query BloomProject(",
    JSON.stringify({
      data: {
        user: {
          projectV2: {
            id: "project-1",
            title: "Bloom",
            status: {
              id: "status-field",
              options: [
                { id: "option-progress", name: "In Progress" },
                { id: "option-review", name: "In Review" },
              ],
            },
          },
        },
      },
    }),
  ],
  [
    "query BloomProjectIssue(",
    JSON.stringify({
      data: {
        node: {
          items: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [
              {
                id: "item-73",
                content: {
                  number: 73,
                  repository: { nameWithOwner: "BraveHeart-tex/Bloom" },
                },
              },
            ],
          },
        },
      },
    }),
  ],
  ["gh project item-edit", ""],
];
