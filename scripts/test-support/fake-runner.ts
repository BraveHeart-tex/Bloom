import type { Process, Result, Runner } from "../lib/runner.ts";

type Command = Parameters<Runner["text"]>[0];

/**
 * A reply to a matched call: its stdout, an Error to throw, a Result for `run`, or a function of
 * the call. `text` and `bytes` throw a failed Result; `run` gives a string the status 0.
 */
type Reply =
  | string
  | Uint8Array
  | Error
  | Result
  | ((call: Call) => string | Uint8Array | Result);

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
  const stdout = (reply: string | Uint8Array | Result) => {
    if (typeof reply === "string" || reply instanceof Uint8Array) return reply;
    if (reply.status !== 0) throw new Error(reply.output);
    return reply.output;
  };
  const runner: Runner = {
    text(command, args, input) {
      const reply = stdout(answer(command, args, input));
      return typeof reply === "string"
        ? reply
        : new TextDecoder().decode(reply);
    },
    bytes(command, args) {
      const reply = stdout(answer(command, args));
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
    run(command, args) {
      const reply = answer(command, args);
      if (typeof reply === "string")
        return Promise.resolve({ status: 0, output: reply });
      if (reply instanceof Uint8Array)
        return Promise.resolve({
          status: 0,
          output: new TextDecoder().decode(reply),
        });
      return Promise.resolve(reply);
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
                { id: "option-backlog", name: "Backlog" },
                { id: "option-todo", name: "To Do" },
                { id: "option-progress", name: "In Progress" },
                { id: "option-review", name: "In Review" },
                { id: "option-canceled", name: "Canceled" },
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
