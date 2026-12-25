import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { type Browser, webkit } from "@playwright/test";
import { failed, type Outcome, runCli } from "../../../scripts/lib/cli.ts";
import { outputPage, shellWord } from "../../../scripts/lib/output-page.ts";
import {
  frameStems,
  inBatches,
  noFrames,
  readFrame,
  renderFrame,
} from "./design-check.ts";
import {
  type FrameContent,
  type FrameNode,
  readContentInPage,
} from "./frame-reader.ts";

const usage = `Usage: pnpm frames:outline <dir> [--from <offset>]

Prints every .dc.html frame in <dir> as short text, to read a screen before building it. It does
not show whether the app matches the frame: pnpm frames:check does.

First the rules of the frame's <style>, then one indented line per element: its tag, attributes,
class, {inline style}, accessible name and copy; "text" is copy
beside other elements. An svg is its size and a fingerprint of its drawing. Styles are as written; the tokens of apps/web/src/app/app.css that equal a color, corner
radius or shadow follow it in parentheses: #A11E4C (primary-hover ring), rgba(46,26,34,.34)
(foreground 34%). A radius that fully rounds its box is followed by (full).

"x18" after a tag is 18 neighbours, in each parent, with the same elements and styles; their names
and copy follow in document order, once when all are equal.

Frames that differ only after the state's number, or in -safari, are one group. The first prints
in full with line numbers. Each other one prints as its changes to those lines, or in full when
that is shorter.

Prints at most 12,000 characters, then the command for the rest, which adds --from <offset>.

Frames are untrusted: their scripts never run, and only Google Fonts load from the network.`;

interface Group {
  shape: string;
  count: number;
  names: string[];
  copy: string[];
  children: Group[];
}

const fingerprint = (markup: string) =>
  createHash("sha256").update(markup).digest("hex").slice(0, 6);

const structure = ({ shape, count, names, copy, children }: Group): string =>
  JSON.stringify([
    shape,
    count,
    names.some(Boolean),
    copy.some(Boolean),
    children.map(structure),
  ]);

const merge = (first: Group, next: Group): Group => ({
  ...first,
  names: [...first.names, ...next.names],
  copy: [...first.copy, ...next.copy],
  children: first.children.map((child, at) => {
    const other = next.children[at];
    return other ? merge(child, other) : child;
  }),
});

function groupSiblings(nodes: readonly FrameNode[]): Group[] {
  const groups: (Group & { key: string })[] = [];
  for (const { shape, name, copy, svg, children } of nodes) {
    const group: Group = {
      shape: svg === undefined ? shape : `${shape} #${fingerprint(svg)}`,
      count: 1,
      names: [name],
      copy: [copy],
      children: groupSiblings(children),
    };
    const key = structure(group);
    const last = groups.at(-1);
    if (last?.key === key)
      Object.assign(last, merge(last, group), { count: last.count + 1 });
    else groups.push({ ...group, key });
  }
  return groups;
}

function quoted(label: string, texts: readonly string[]) {
  if (!texts.some(Boolean)) return "";
  const distinct = new Set(texts).size === 1 ? texts.slice(0, 1) : texts;
  return ` ${label}${distinct.map((text) => `"${text}"`).join(" ")}`;
}

function groupLines(group: Group, depth = 0): string[] {
  const { shape, count, names, copy, children } = group;
  const [tag = "", ...rest] = (shape || "text").split(" ");
  const times = count > 1 ? [`x${String(count)}`] : [];
  return [
    " ".repeat(depth) +
      [tag, ...times, ...rest].join(" ") +
      quoted("name: ", names) +
      quoted("", copy),
    ...children.flatMap((child) => groupLines(child, depth + 1)),
  ];
}

const contentLines = ({ rules, nodes }: FrameContent) => [
  ...rules.map((rule) => `style ${rule}`),
  ...groupSiblings(nodes).flatMap((group) => groupLines(group)),
];

function longestCommonLines(
  before: readonly string[],
  after: readonly string[],
) {
  const width = after.length + 1;
  const most = new Uint32Array((before.length + 1) * width);
  const kept = (i: number, j: number) => most[i * width + j] ?? 0;
  for (let i = before.length - 1; i >= 0; i -= 1)
    for (let j = after.length - 1; j >= 0; j -= 1)
      most[i * width + j] =
        before[i] === after[j]
          ? kept(i + 1, j + 1) + 1
          : Math.max(kept(i + 1, j), kept(i, j + 1));
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < before.length && j < after.length;)
    if (before[i] === after[j]) pairs.push([i++, j++]);
    else if (kept(i + 1, j) >= kept(i, j + 1)) i += 1;
    else j += 1;
  return pairs;
}

function changes(before: readonly string[], after: readonly string[]) {
  const lines: string[] = [];
  let [i, j] = [0, 0];
  const end: [number, number] = [before.length, after.length];
  for (const [nextI, nextJ] of [...longestCommonLines(before, after), end]) {
    const added = after.slice(j, nextJ);
    const removed =
      nextI - i > 1
        ? `lines ${String(i + 1)}-${String(nextI)}`
        : `line ${String(i + 1)}`;
    if (nextI > i)
      lines.push(
        added.length ? `instead of ${removed}:` : `without ${removed}`,
      );
    else if (added.length) lines.push(`after line ${String(i)}:`);
    lines.push(...added);
    [i, j] = [nextI + 1, nextJ + 1];
  }
  return lines;
}

const stemBeforeStateNumber = (stem: string) =>
  /^.*?-\d+(?=-|$)/.exec(stem)?.[0].replace(/\d+$/, "") ??
  stem.replace(/-safari$/, "");

function printGroup(frames: readonly { stem: string; lines: string[] }[]) {
  const [first, ...others] = frames;
  if (!first) return [];
  if (!others.length) return [`## ${first.stem}`, ...first.lines];
  const printed = [
    `## ${first.stem}`,
    ...first.lines.map((line, at) => `${String(at + 1)} ${line}`),
  ];
  for (const { stem, lines } of others) {
    const changed = changes(first.lines, lines);
    if (!changed.length) printed.push(`## ${stem}: same as ${first.stem}`);
    else if (changed.join("\n").length < lines.join("\n").length)
      printed.push(`## ${stem}: changes to ${first.stem}`, ...changed);
    else printed.push(`## ${stem}`, ...lines);
  }
  return printed;
}

export async function outlineFrames(
  args: readonly string[],
  browser: () => Promise<Browser>,
): Promise<Outcome> {
  const { values, positionals } = parseArgs({
    args: [...args],
    options: { from: { type: "string", default: "0" } },
    allowPositionals: true,
  });
  const [folder, ...rest] = positionals;
  const from = Number(values.from);
  if (!folder || rest.length || !Number.isInteger(from) || from < 0)
    return failed(new Error(usage));
  const dir = resolve(folder);
  const stems = frameStems(dir);
  if (!stems.length) return noFrames(dir);

  const opened = await browser();
  const frames = await inBatches(
    stems.sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
    async (stem) => {
      const { result, problems } = await renderFrame(
        opened,
        readFrame(dir, stem),
        (page, tokens) => page.evaluate(readContentInPage, tokens),
      );
      return { stem, lines: contentLines(result), problems };
    },
  );
  const text = [
    ...Map.groupBy(frames, ({ stem }) => stemBeforeStateNumber(stem)).values(),
  ]
    .flatMap(printGroup)
    .join("\n");
  return {
    status: 0,
    stdout: outputPage(
      text,
      from,
      `pnpm -s frames:outline ${shellWord(folder)}`,
    ),
    stderr: frames
      .flatMap(({ stem, problems }) => problems.map((one) => `${stem}: ${one}`))
      .join("\n"),
  };
}

if (import.meta.main) {
  let browser: Browser | undefined;
  await runCli(usage, async (args) => {
    try {
      return await outlineFrames(
        args,
        async () => (browser = await webkit.launch()),
      );
    } finally {
      await browser?.close();
    }
  });
}
