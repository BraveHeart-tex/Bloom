import { diff } from "node:util";

const MAX_COMPARED_WORDS = 6_000;

const cutLine = (text: string) => {
  const head = /^.{1,60}(?=\s)|^.{60}/su.exec(text)?.[0];
  const tail = (/(?<=\s).{1,60}$/su.exec(text) ?? /.{60}$/su.exec(text))?.[0];
  if (head === undefined && tail === undefined) return text;
  const cut = text.length - (head?.length ?? 0) - (tail?.length ?? 0);
  const marker = `[... ${String(cut)} cut ...]`;
  return cut > marker.length ? `${head ?? ""}${marker}${tail ?? ""}` : text;
};

const cutLines = (text: string) => text.split("\n").map(cutLine).join("\n");

const wordsOf = (text: string) =>
  text.match(/\n|[^\S\n]+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [];

function cutChange(lines: readonly string[]) {
  const textOf = (sign: string) =>
    lines
      .filter((line) => line.startsWith(sign))
      .map((line) => line.slice(1))
      .join("\n");
  const removed = wordsOf(textOf("-"));
  const added = wordsOf(textOf("+"));
  if (!removed.length || !added.length) return lines;
  if (removed.length + added.length > MAX_COMPARED_WORDS) return lines;
  const printed = { "-": "", "+": "" };
  let unchanged = "";
  const endUnchanged = () => {
    const text = cutLines(unchanged);
    printed["-"] += text;
    printed["+"] += text;
    unchanged = "";
  };
  for (const [side, word] of diff(removed, added)) {
    if (side === 0) unchanged += word;
    else {
      endUnchanged();
      printed[side === 1 ? "-" : "+"] += word;
    }
  }
  endUnchanged();
  const left = { "-": printed["-"].split("\n"), "+": printed["+"].split("\n") };
  return lines.map((line) => {
    const sign = line[0];
    return sign === "-" || sign === "+"
      ? `${sign}${left[sign].shift() ?? ""}`
      : line;
  });
}

function cutHunk(hunk: string) {
  const [header = "", ...lines] = hunk.replace(/\n$/, "").split("\n");
  const printed = [header];
  let change: string[] = [];
  const endChange = () => {
    printed.push(...cutChange(change));
    change = [];
  };
  for (const line of lines) {
    if (/^[-+\\]/.test(line)) change.push(line);
    else {
      endChange();
      printed.push(` ${cutLine(line.slice(1))}`);
    }
  }
  endChange();
  return `${printed.join("\n")}\n`;
}

export function cutUnchangedText(fileDiff: string) {
  const [header = "", ...hunks] = fileDiff.split(/^(?=@@ )/m);
  return header + hunks.map(cutHunk).join("");
}
