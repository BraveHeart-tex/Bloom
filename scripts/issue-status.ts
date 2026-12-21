import { failed, runCli, type Outcome } from "./lib/cli.ts";
import {
  setStatus,
  type Status,
  statuses,
  statusFor,
  triageStates,
  type TriageState,
} from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

const usage = `Usage: pnpm issue:status <issue number> <Status or triage label>

Sets a Bloom issue's Project Status, adding the issue to the Project first when missing. Give a
Status (${statuses.join(", ")}) or a triage label to keep Status in step with it: ready-for-agent
and ready-for-human set To Do, wontfix sets Canceled, needs-triage and needs-info set Backlog.`;

function target(value: string | undefined): Status {
  if (triageStates.includes(value as TriageState))
    return statusFor(value as TriageState);
  if (statuses.includes(value as Status)) return value as Status;
  throw new Error(
    `Expected a Status or a triage label, got ${String(value)}.\n\n${usage}`,
  );
}

export function issueStatus(args: readonly string[], runner: Runner): Outcome {
  try {
    const [ref, value, ...rest] = args;
    if (rest.length || !ref || !/^[1-9]\d*$/.test(ref)) throw new Error(usage);
    const status = target(value);
    setStatus(runner, Number(ref), status);
    return { status: 0, stdout: `#${ref} Status: ${status}` };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => issueStatus(args, systemRunner));
}
