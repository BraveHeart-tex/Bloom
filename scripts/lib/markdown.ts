interface Link {
  line: number;
  target: string;
}

export interface Markdown {
  links: Link[];
  anchors: ReadonlySet<string>;
}

const fenceOpening = /^\s*(?:(?:>|[-*+]|\d+[.)])\s+)*(`{3,}(?=[^`]*$)|~{3,})/;
const container = String.raw`(?:(?:>|[-*+]|\d+[.)]) {1,4})*`;
const heading = new RegExp(`^ {0,3}${container}#{1,6}(?:[ \\t]+|$)`);
const underline = /^ {0,3}(?:=+|-+)\s*$/;
const containerStart = /^\s*(?:>|\||(?:[-*+]|\d+[.)])\s)/;
const codeSpan =
  /\\[^\n]|(?<!`)(?<ticks>`+)(?!`)(?<code>[\s\S]*?)(?<!`)\k<ticks>(?!`)|`+/g;
const comment = /<!--[\s\S]*?-->/g;
const inlineTarget =
  /\(\s*(?:<([^<>\n]*)>|((?:[^\s()\\<]|\\.|\((?:[^\s()\\]|\\.)*\))(?:[^\s()\\]|\\.|\((?:[^\s()\\]|\\.)*\))*))(?:\s+(?:"[^"]*"|'[^']*'|\([^()]*\)))?\s*\)/y;
const definition =
  /^ {0,3}\[(?!\^)(?:[^[\]\\]|\\.)+\]:[ \t]*(?:<([^<>]*)>|([^\s<]\S*))(?:[ \t]+(?:"[^"]*"|'[^']*'|\([^()]*\)))?[ \t]*$/;
const escapedPunctuation = /\\([!-/:-@[-`{-~])/g;

const blank = (text: string) => text.replace(/[^\n]/g, " ");

function withoutFrontMatter(lines: string[]) {
  const end = lines[0] === "---" ? lines.indexOf("---", 1) : -1;
  return lines.map((line, index) => (index <= end ? "" : line));
}

function withoutFences(lines: string[]) {
  let fence: string | undefined;
  return lines.map((line) => {
    if (fence === undefined) {
      fence = fenceOpening.exec(line)?.[1];
      return fence === undefined ? line : "";
    }
    const closing = /^[\s>]*(`{3,}|~{3,})\s*$/.exec(line)?.[1];
    if (closing?.startsWith(fence)) fence = undefined;
    return "";
  });
}

function blocks(lines: string[]) {
  const found: string[][] = [];
  let open = false;
  for (const [index, line] of lines.entries()) {
    const previous = lines[index - 1] ?? "";
    const quoted = /^\s*>/.test(line) && /^\s*>/.test(previous);
    const starts = heading.test(line) || (containerStart.test(line) && !quoted);
    if (!open || starts || line.trim() === "") found.push([]);
    found.at(-1)?.push(line);
    open = line.trim() !== "" && !heading.test(line) && !underline.test(line);
  }
  return found;
}

const withoutCodeSpans = (block: string) =>
  block.replace(codeSpan, (match, _ticks, code: string | undefined) =>
    code === undefined ? match : match.replace(/[^\n]/g, "x"),
  );

function blockLinks(block: string, firstLine: number) {
  const links: Link[] = [];
  const add = (index: number, target: string) => {
    if (/\{\{.*?\}\}/.test(target)) return;
    links.push({
      line: firstLine + block.slice(0, index).split("\n").length - 1,
      target: target.replace(escapedPunctuation, "$1"),
    });
  };
  let depth = 0;
  for (const { 0: token, index } of block.matchAll(/\\[^\n]|[[\]]/g)) {
    if (token === "[") depth += 1;
    if (token !== "]" || depth === 0) continue;
    depth -= 1;
    inlineTarget.lastIndex = index + 1;
    const match = inlineTarget.exec(block);
    if (match) add(index, match[1] ?? match[2] ?? "");
  }
  let offset = 0;
  for (const line of block.split("\n")) {
    const match = definition.exec(line);
    if (match) add(offset, match[1] ?? match[2] ?? "");
    offset += line.length + 1;
  }
  return links;
}

const removed = /[^\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\- ]/gu;
const literalUnderscore = "\u{E000}";
const literal = (text: string) =>
  text.replace(removed, "").replaceAll("_", literalUnderscore);

function slug(markdown: string) {
  return markdown
    .replace(codeSpan, (match, _ticks, code: string | undefined) =>
      literal(code?.replace(/^ (.*\S.*) $/, "$1") ?? match),
    )
    .replace(/!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])/g, "")
    .replace(/\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])/g, "$1")
    .replace(/<\/?[a-z][a-z0-9-]*(?:\s[^>]*)?\/?>/gi, "")
    .replace(/&(?:[a-z][a-z0-9]*|#\d+|#x[0-9a-f]+);/gi, "")
    .replace(
      /(?<![\p{L}\p{N}_])(_+)(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}_])/gu,
      "$2",
    )
    .replaceAll(literalUnderscore, "_")
    .trim()
    .toLowerCase()
    .replace(removed, "")
    .replaceAll(" ", "-");
}

function headingText(raw: string[], visible: string[]) {
  const [first = ""] = visible;
  const marker = heading.exec(first)?.[0];
  if (marker !== undefined)
    return (raw[0] ?? "").slice(marker.length).replace(/(?:^|\s+)#+\s*$/, "");
  const underlined =
    visible.length > 1 &&
    underline.test(visible.at(-1) ?? "") &&
    first.trim() !== "" &&
    !containerStart.test(first);
  return underlined
    ? raw
        .slice(0, -1)
        .map((line) => line.trim())
        .join(" ")
    : undefined;
}

function anchorsOf(headings: string[]) {
  const uses = new Map<string, number>();
  for (const text of headings) {
    const base = slug(text);
    let anchor = base;
    let count = uses.get(base) ?? 0;
    while (uses.has(anchor)) {
      count += 1;
      anchor = `${base}-${String(count)}`;
    }
    uses.set(base, count);
    uses.set(anchor, uses.get(anchor) ?? 0);
  }
  return new Set(uses.keys());
}

export function readMarkdown(text: string): Markdown {
  const raw = withoutFences(withoutFrontMatter(text.split(/\r?\n/)));
  const visible = blocks(raw)
    .map((block) => withoutCodeSpans(block.join("\n")))
    .join("\n")
    .replace(comment, blank)
    .split("\n");
  const links: Link[] = [];
  const headings: string[] = [];
  let start = 0;
  for (const block of blocks(visible)) {
    const end = start + block.length;
    links.push(...blockLinks(block.join("\n"), start + 1));
    const title = headingText(raw.slice(start, end), block);
    if (title !== undefined) headings.push(title);
    start = end;
  }
  return { links, anchors: anchorsOf(headings) };
}
