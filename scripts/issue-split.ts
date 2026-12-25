import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { failed, runCli, type Outcome } from "./lib/cli.ts";
import { triageStates, type TriageState } from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";
import { createIssue } from "./issue-create.ts";
import { applyEdit } from "./issue-edit.ts";
import { lintParent, lintTicket } from "./ticket-lint.ts";

export const usage = `Usage: pnpm issue:split <manifest.json>

Publishes an approved split from one manifest: a tracking parent (new, or an existing issue given
by "number") and its slices. Bodies are Markdown files beside the manifest that name each other
as {{key}}. Every body is linted first (parents with ticket:lint --parent) and nothing is written
when one fails. Slices are created with pnpm issue:create in blocker order under the parent, with
each {{key}} drafted as #0; then every body is rewritten with the real numbers and read back. An
existing parent gets its new body, and "state" and "parent" when given, through pnpm issue:edit.
Progress is saved to <manifest>.state.json, so a rerun after a failure resumes and never creates
an issue twice. Prints JSON mapping each key to its issue number. Manifest format:
docs/agents/tickets.md, under Splitting.`;

interface Entry {
  key: string;
  body: string;
  number?: number;
  title?: string;
  priority?: string;
  category?: string;
  state?: string;
  parent?: number;
  blockedBy?: (string | number)[];
}

interface Manifest {
  parent: Entry;
  tickets: Entry[];
}

interface Progress {
  number: number;
  created: boolean;
  final?: boolean;
}

const placeholder = /\{\{([^{}\n]+)\}\}/g;

function read(path: string) {
  const manifest = JSON.parse(readFileSync(path, "utf8")) as Partial<Manifest>;
  const { parent, tickets } = manifest;
  if (!parent || !Array.isArray(tickets) || !tickets.length)
    throw new Error("The manifest needs a parent and at least one ticket.");
  const keys = new Set<string>();
  for (const entry of [parent, ...tickets]) {
    const name = typeof entry.key === "string" ? entry.key : "?";
    if (!/^[\w-]+$/.test(name))
      throw new Error(`Entry ${name} needs a key of letters, digits, - or _.`);
    if (keys.has(name)) throw new Error(`Duplicate key ${name}.`);
    keys.add(name);
    if (typeof entry.body !== "string" || !entry.body)
      throw new Error(`Entry ${name} needs a body file.`);
    const isNew = entry !== parent || parent.number === undefined;
    if (isNew && (!entry.title?.trim() || !entry.priority))
      throw new Error(`Entry ${name} needs a title and a priority.`);
    if (entry.state && !triageStates.includes(entry.state as TriageState))
      throw new Error(
        `Entry ${name} has state ${entry.state}, not one of ${triageStates.join(", ")}.`,
      );
  }
  if (
    parent.number !== undefined &&
    (!Number.isSafeInteger(parent.number) || parent.number < 1)
  )
    throw new Error("The parent number must be an issue number.");
  if (parent.blockedBy?.length)
    throw new Error("The parent has no blockers; put them on its slices.");
  return { parent, tickets };
}

function inOrder({ parent, tickets }: Manifest) {
  const byKey = new Map(tickets.map((ticket) => [ticket.key, ticket]));
  const order: Entry[] = [parent];
  const visiting = new Set<string>();
  const visit = (key: string) => {
    const ticket = byKey.get(key);
    if (!ticket) throw new Error(`Unknown blocker key ${key}.`);
    if (order.includes(ticket)) return;
    if (visiting.has(key)) throw new Error(`Blocker cycle at ${key}.`);
    visiting.add(key);
    for (const blocker of ticket.blockedBy ?? [])
      if (typeof blocker === "string") visit(blocker);
    order.push(ticket);
  };
  for (const ticket of tickets) visit(ticket.key);
  return order;
}

export function splitIssues(args: readonly string[], runner: Runner): Outcome {
  const [path, ...rest] = args;
  if (!path || rest.length) return failed(new Error(usage));
  const statePath = `${path.replace(/\.json$/, "")}.state.json`;
  let state: Record<string, Progress> = {};
  let drafts: string | undefined;
  try {
    const manifest = read(path);
    const order = inOrder(manifest);
    const parent = manifest.parent;
    const dir = dirname(resolve(path));
    const texts = new Map(
      order.map((entry) => [
        entry.key,
        readFileSync(resolve(dir, entry.body), "utf8"),
      ]),
    );
    const fill = (text: string, numbers: Record<string, number>) =>
      text.replace(placeholder, (_, key: string) => {
        if (!texts.has(key)) throw new Error(`Unknown placeholder {{${key}}}.`);
        return `#${String(numbers[key] ?? 0)}`;
      });
    const draft = new Map(
      order.map((entry) => [entry.key, fill(texts.get(entry.key) ?? "", {})]),
    );
    const problems = order.flatMap((entry) =>
      (entry === parent ? lintParent : lintTicket)(
        draft.get(entry.key) ?? "",
      ).map((problem) => `${entry.key}: ${problem}`),
    );
    if (problems.length)
      throw new Error(`Ticket bodies:\n- ${problems.join("\n- ")}`);

    state = existsSync(statePath)
      ? (JSON.parse(readFileSync(statePath, "utf8")) as typeof state)
      : {};
    const save = () => {
      writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`);
    };
    const folder = mkdtempSync(join(tmpdir(), "bloom-issue-split-"));
    drafts = folder;
    const file = (key: string, text: string) => {
      const target = join(folder, `${key}.md`);
      writeFileSync(target, text);
      return target;
    };
    const number = (key: string) => {
      const saved = state[key]?.number;
      if (!saved) throw new Error(`${key} has no issue number yet.`);
      return saved;
    };

    if (parent.number !== undefined)
      state[parent.key] ??= { number: parent.number, created: true };
    for (const entry of order) {
      if (state[entry.key]?.created) continue;
      const isParent = entry === parent;
      const blockers = (entry.blockedBy ?? []).map((blocker) =>
        typeof blocker === "number" ? blocker : number(blocker),
      );
      const known = state[entry.key]?.number;
      const outcome = createIssue(
        [
          ...["--title", entry.title ?? ""],
          ...["--body-file", file(entry.key, draft.get(entry.key) ?? "")],
          ...["--priority", entry.priority ?? ""],
          ...(entry.state ? ["--state", entry.state] : []),
          ...(entry.category ? ["--category", entry.category] : []),
          ...(isParent
            ? [
                "--parent-ticket",
                ...(entry.parent ? ["--parent", String(entry.parent)] : []),
              ]
            : ["--parent", String(number(parent.key))]),
          ...(blockers.length ? ["--blocked-by", blockers.join(",")] : []),
          ...(known ? ["--resume", String(known)] : []),
        ],
        runner,
      );
      if (outcome.status !== 0) {
        const exists = /--resume (\d+)/.exec(outcome.stderr ?? "");
        if (exists?.[1]) {
          state[entry.key] = { number: Number(exists[1]), created: false };
          save();
        }
        throw new Error(`${entry.key}: ${String(outcome.stderr)}`);
      }
      const created = JSON.parse(outcome.stdout ?? "{}") as { number: number };
      state[entry.key] = { number: created.number, created: true };
      save();
    }

    const numbers = Object.fromEntries(
      order.map((entry) => [entry.key, number(entry.key)]),
    );
    for (const entry of order) {
      const progress = state[entry.key];
      if (!progress || progress.final) continue;
      const body = fill(texts.get(entry.key) ?? "", numbers);
      const existing = entry === parent && parent.number !== undefined;
      if (existing || body !== draft.get(entry.key))
        applyEdit(runner, {
          number: progress.number,
          bodyFile: file(entry.key, body),
          parentTicket: entry === parent,
          ...(existing && parent.state
            ? { state: parent.state as TriageState }
            : {}),
          ...(existing && parent.parent ? { parent: parent.parent } : {}),
        });
      progress.final = true;
      save();
    }
    return { status: 0, stdout: JSON.stringify(numbers) };
  } catch (error) {
    const outcome = failed(error);
    return Object.keys(state).length
      ? {
          ...outcome,
          stderr: `${String(outcome.stderr)}\nProgress is in ${statePath}. Fix the cause, then rerun pnpm issue:split ${path}.`,
        }
      : outcome;
  } finally {
    if (drafts) rmSync(drafts, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => splitIssues(args, systemRunner));
}
