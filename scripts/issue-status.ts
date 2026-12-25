import { failed, runCli, type Outcome } from "./lib/cli.ts";
import { setTriageState } from "./lib/issue.ts";
import {
  setStatus,
  type Status,
  statuses,
  triageStates,
  type TriageState,
} from "./lib/project.ts";
import { type Runner, systemRunner } from "./lib/runner.ts";

export const usage = `Usage: pnpm issue:status <issue number> <Status or triage label>

Given a triage label, makes it the issue's only triage label (removing any other) and sets the
Project Status that matches it: ready-for-agent and ready-for-human set To Do, wontfix sets
Canceled, needs-triage and needs-info set Backlog. Given a Status (${statuses.join(", ")}), sets only
the Project Status. Adds the issue to the Project first when missing and reads the labels back.`;

export function issueStatus(args: readonly string[], runner: Runner): Outcome {
  try {
    const [ref, value, ...rest] = args;
    if (rest.length || !ref || !/^[1-9]\d*$/.test(ref)) throw new Error(usage);
    if (triageStates.includes(value as TriageState)) {
      const status = setTriageState(runner, Number(ref), value as TriageState);
      return {
        status: 0,
        stdout: `#${ref} label: ${String(value)}, Status: ${status}`,
      };
    }
    if (!statuses.includes(value as Status))
      throw new Error(
        `Expected a Status or a triage label, got ${String(value)}.\n\n${usage}`,
      );
    setStatus(runner, Number(ref), value as Status);
    return { status: 0, stdout: `#${ref} Status: ${String(value)}` };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main) {
  await runCli(usage, (args) => issueStatus(args, systemRunner));
}
