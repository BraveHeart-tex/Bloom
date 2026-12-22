import {
  repo,
  setStatus,
  statusFor,
  triageStates,
  type TriageState,
} from "./project.ts";
import type { Runner } from "./runner.ts";

export const normalized = (text: string) =>
  text.replace(/\r\n?/g, "\n").trimEnd();

export function issueNumber(value: string, name: string) {
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)))
    throw new Error(`--${name} takes issue numbers, not ${value}.`);
  return Number(value);
}

export function databaseId(runner: Runner, number: number) {
  let raw: string;
  try {
    raw = runner.text("gh", ["api", `repos/${repo}/issues/${String(number)}`]);
  } catch (error) {
    throw new Error(`#${String(number)} is not an issue in ${repo}.`, {
      cause: error,
    });
  }
  const found = JSON.parse(raw) as { id: number; pull_request?: unknown };
  if (found.pull_request)
    throw new Error(`#${String(number)} is a pull request, not an issue.`);
  return found.id;
}

export function setParent(runner: Runner, child: number, parent: number) {
  runner.text("gh", [
    ...["api", "--method", "POST"],
    `repos/${repo}/issues/${String(parent)}/sub_issues`,
    ...["-F", `sub_issue_id=${String(databaseId(runner, child))}`],
    ...["-F", "replace_parent=true"],
  ]);
}

function labelsOf(runner: Runner, number: number) {
  const { labels } = JSON.parse(
    runner.text("gh", [
      ...["issue", "view", String(number), "--repo", repo],
      ...["--json", "labels"],
    ]),
  ) as { labels: { name: string }[] };
  return labels.map(({ name }) => name);
}

const isTriage = (label: string) => triageStates.includes(label as TriageState);

export function setTriageState(
  runner: Runner,
  number: number,
  state: TriageState,
) {
  const n = String(number);
  const labels = labelsOf(runner, number);
  const remove = labels.filter((label) => isTriage(label) && label !== state);
  if (remove.length || !labels.includes(state))
    runner.text("gh", [
      ...["issue", "edit", n, "--repo", repo],
      ...(remove.length ? ["--remove-label", remove.join(",")] : []),
      ...(labels.includes(state) ? [] : ["--add-label", state]),
    ]);
  setStatus(runner, number, statusFor(state));
  const saved = labelsOf(runner, number).filter(isTriage);
  if (saved.length !== 1 || saved[0] !== state)
    throw new Error(
      `Read-back mismatch: #${n} has triage labels ${saved.join(", ") || "none"}, not ${state}.`,
    );
  return statusFor(state);
}
