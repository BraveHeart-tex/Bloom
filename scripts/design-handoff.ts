import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { failed, type Outcome, runCli } from "./lib/cli.ts";
import { systemRunner } from "./lib/runner.ts";
import { frameId, stateColumns, stateRowProblems } from "./lib/ticket.ts";

export const usage = `Usage: pnpm design:handoff <n>

Checks apps/web/lab/<n>/handoff.json against its contract and the lab's registry, then writes to a
new temporary folder and prints the path of each file:

  approval-entry.md    the approval entry, for pnpm evidence:post <n> --from <file>
  approved-design.md   the "Approved design" table for the design ticket
  frames-<ticket>.md   the "Frames" section of each build ticket

It never posts. For lab designs only; a canvas design uses the templates in
.agents/skills/design-ticket/templates/.`;

type Text = string | number;
type List<Item> = Item[] | string;

interface Handoff {
  designTicket: Text;
  baseCommit: Text;
  u1Item: Text;
  direction: {
    letter: Text;
    name: Text;
    compared: Text[];
    reviewRounds: Text;
  };
  approval: {
    statement: Text;
    date: Text;
    source: { kind: Text; version: Text; url: Text; approvedPage: Text };
  };
  checks: {
    render: Text;
    screenshots: Text;
    contrast: List<Text>;
    notVerified: List<Text>;
  };
  frames: {
    id: Text;
    shows: Text;
    nonColorCue: Text;
    supersedes: Text;
    setup: Record<
      "account" | "session" | "connection" | "url" | "data" | "action",
      Text
    >;
    knownDifferences: List<Text>;
  }[];
  sharedInEveryFrame: Text;
  tokenDecisions: List<{ value: Text; decision: Text; frames: Text[] }>;
  decisions: List<{ decision: Text; copy: Text; rule: Text }>;
  buildTickets: List<{ ticket: Text; frames: List<Text> }>;
  openQuestions: List<Text>;
}

const contract = fileURLToPath(
  new URL("../.agents/skills/design-handoff/contract/", import.meta.url),
);
const line = (text: Text) => String(text).replace(/\s+/g, " ").trim();
const absent = (text: Text) => /^(?:none|not applicable)$/i.test(line(text));
const list = <Item>(items: List<Item>): Item[] =>
  typeof items === "string" ? [] : items;
const joined = (items: List<Text>) =>
  list(items).map(line).join("; ") || "none";
const cell = (text: Text) => line(text).replace(/(?<!\\)\|/g, "\\|");
const table = (header: readonly string[], rows: readonly Text[][]) =>
  [header, header.map(() => "---"), ...rows]
    .map((row) => `| ${row.map(cell).join(" | ")} |`)
    .join("\n");

function framesByTicket({ buildTickets }: Handoff) {
  const owned = new Map<string, Set<string>>();
  for (const { ticket, frames } of list(buildTickets)) {
    const number = line(ticket).replace(/^#/, "");
    if (!/^[1-9]\d*$/.test(number))
      throw new Error(`The build ticket "${number}" is not an issue number.`);
    const ids = list(frames)
      .map(line)
      .filter((id) => !absent(id));
    owned.set(number, new Set([...(owned.get(number) ?? []), ...ids]));
  }
  return owned;
}

const setupHeader = ["Frame", "Proof", ...stateColumns.map(({ name }) => name)];

const setupRow = ({
  id,
  setup,
  knownDifferences,
}: Handoff["frames"][number]) => [
  line(id),
  "visual review at 402x874",
  setup.account,
  setup.session,
  setup.connection,
  setup.url,
  setup.data,
  setup.action,
  joined(knownDifferences),
];

function frameProblems(
  n: string,
  handoff: Handoff,
  owned: ReadonlyMap<string, ReadonlySet<string>>,
  registry: string,
) {
  const registered = new Set(
    [...registry.matchAll(/"([^"\n]+)"\s*:/g)]
      .map(([, key = ""]) => key)
      .filter(
        (key) => key.startsWith(`${n}·`) && key.match(frameId)?.[0] === key,
      ),
  );
  const ids = handoff.frames.map(({ id }) => line(id));
  const problems = handoff.frames.flatMap((frame, index) => {
    const id = line(frame.id);
    const owners = [...owned]
      .filter(([, frames]) => frames.has(id))
      .map(([ticket]) => `#${ticket}`);
    return [
      ...(ids.indexOf(id) === index
        ? []
        : [`The frame ${id} is listed twice under frames.`]),
      ...(registered.has(id)
        ? []
        : [`The frame ${id} is not in apps/web/lab/registry.ts.`]),
      ...(owners.length === 0
        ? [`The frame ${id} is owned by no build ticket.`]
        : []),
      ...(owners.length > 1
        ? [
            `The frame ${id} is owned by ${owners.join(" and ")}; give it one build ticket.`,
          ]
        : []),
      ...stateRowProblems(id, setupHeader, setupRow(frame).map(line)),
    ];
  });
  for (const [ticket, frames] of owned)
    for (const id of frames)
      if (!ids.includes(id))
        problems.push(
          `The frame ${id} of build ticket #${ticket} is not under frames.`,
        );
  return problems;
}

function approvalEntry(n: string, handoff: Handoff) {
  const { approval, checks, direction, frames } = handoff;
  const { source } = approval;
  const letter = line(direction.letter);
  const steps = [
    `Compared ${String(direction.compared.length)} directions (${direction.compared.map(line).join(", ")}) in the design lab, synthetic data only. Review rounds: ${line(direction.reviewRounds)}. The product owner chose direction ${letter}.`,
    `Rendered the ${String(frames.length)} approved frames: ${line(checks.render)}. Screenshots: ${line(checks.screenshots)}.`,
    `The product owner approved commit ${line(source.version)} on ${line(approval.date)}: "${line(approval.statement)}"`,
  ];
  const decisions = list(handoff.decisions).map(({ decision, copy, rule }) =>
    [
      line(decision),
      ...(absent(copy) ? [] : [`copy: "${line(copy)}"`]),
      ...(absent(rule) ? [] : [`rule: ${line(rule)}`]),
    ].join("; "),
  );
  const tokens = list(handoff.tokenDecisions).map(
    ({ value, decision, frames: used }) =>
      `${line(value)}: ${line(decision)} (${used.map(line).join(", ")})`,
  );
  const each = (label: string, items: readonly string[]) =>
    (items.length ? items : ["none"]).map((item) => `  - ${label}: ${item}`);
  return [
    `- Title: Design approved - Direction ${letter} "${line(direction.name)}"`,
    "- Who: coding agent (frames, checks); product owner (direction choice and approval)",
    "- Environment: local",
    `- Commit: ${line(handoff.baseCommit)}`,
    `- Covers: #${n} approval of direction ${letter}${absent(handoff.u1Item) ? "" : `; U1 item ${line(handoff.u1Item)}`}`,
    "- Steps:",
    ...steps.map((step, index) => `  ${String(index + 1)}. ${step}`),
    "- Expected: every listed state drawn at 402x874 CSS px; text >= 4.5:1, large text and non-text >= 3:1; a non-color cue per state; every open choice decided.",
    "- Observed:",
    ...frames.map(
      ({ id, nonColorCue }) => `  - [x] ${line(id)}: ${line(nonColorCue)}`,
    ),
    ...each("Contrast", list(checks.contrast).map(line)),
    ...each("Decision", decisions),
    ...each("Token decision", tokens),
    ...each("Not verified", list(checks.notVerified).map(line)),
    ...each("Open for build tickets", list(handoff.openQuestions).map(line)),
    "- Result: pass",
    `- Artifacts: approval commit [${line(source.version)}](${line(source.url)}); [approved page](${line(source.approvedPage)})`,
    "",
  ].join("\n");
}

const viewing = (n: string, { approval: { source } }: Handoff) =>
  `Each frame is \`apps/web/lab/${n}/<stem>.tsx\` at the approval commit [${line(source.version)}](${line(source.url)}); \`pnpm lab\` shows it at \`/?frame=<ID>\`.`;

const approvedDesign = (n: string, handoff: Handoff) => `## Approved design

**Direction ${line(handoff.direction.letter)} "${line(handoff.direction.name)}"**, approved by the product owner on ${line(handoff.approval.date)}: [approved page](${line(handoff.approval.source.approvedPage)}). Evidence: the approval entry in this ticket's comments. ${viewing(n, handoff)}

${table(
  ["Frame", "Shows"],
  handoff.frames.map(({ id, shows, supersedes }) => [
    id,
    `${line(shows)}${absent(supersedes) ? "" : `; supersedes ${line(supersedes)}`}`,
  ]),
)}

Shared in every frame: ${line(handoff.sharedInEveryFrame)}
`;

const framesSection = (
  n: string,
  handoff: Handoff,
  owned: ReadonlySet<string>,
) => `## Frames

Approved in #${n} ("Approved design" table). ${viewing(n, handoff)}

${table(
  setupHeader,
  handoff.frames.filter(({ id }) => owned.has(line(id))).map(setupRow),
)}
`;

export function paperwork(n: string, handoff: Handoff, registry: string) {
  const ticket = line(handoff.designTicket).replace(/^#/, "");
  if (ticket !== n)
    throw new Error(`The file is for design ticket #${ticket}, not #${n}.`);
  const { kind } = handoff.approval.source;
  if (kind !== "commit")
    throw new Error(
      `approval.source.kind is ${line(kind)}; this command needs a lab design's approval commit.`,
    );
  const owned = framesByTicket(handoff);
  const problems = frameProblems(n, handoff, owned, registry);
  if (problems.length) throw new Error(problems.join("\n"));
  return new Map([
    ["approval-entry.md", approvalEntry(n, handoff)],
    ["approved-design.md", approvedDesign(n, handoff)],
    ...[...owned]
      .filter(([, frames]) => frames.size)
      .map(
        ([build, frames]) =>
          [`frames-${build}.md`, framesSection(n, handoff, frames)] as const,
      ),
  ]);
}

export async function designHandoff(
  args: readonly string[],
  root: string,
): Promise<Outcome> {
  try {
    const [n = "", ...rest] = args;
    if (!/^[1-9]\d*$/.test(n) || rest.length) throw new Error(usage);
    const lab = join(root, "apps/web/lab");
    const file = join(lab, n, "handoff.json");
    const text = readFileSync(file, "utf8");
    const { status, output } = await systemRunner.run("jq", [
      "-r",
      "--slurpfile",
      "contract",
      join(contract, "handoff.json"),
      "-f",
      join(contract, "check.jq"),
      file,
    ]);
    if (status !== 0) throw new Error(output.trim());
    const files = paperwork(
      n,
      JSON.parse(text) as Handoff,
      readFileSync(join(lab, "registry.ts"), "utf8"),
    );
    const folder = mkdtempSync(join(tmpdir(), "bloom-design-handoff-"));
    return {
      status: 0,
      stdout: [...files]
        .map(([name, content]) => {
          const path = join(folder, name);
          writeFileSync(path, content);
          return path;
        })
        .join("\n"),
    };
  } catch (error) {
    return failed(error);
  }
}

if (import.meta.main)
  await runCli(usage, (args) =>
    designHandoff(args, fileURLToPath(new URL("..", import.meta.url))),
  );
