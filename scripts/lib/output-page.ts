const MAX_OUTPUT = 12_000 - "\n".length;
const MIN_PAGE = 1_000;

export const shellWord = (word: string) =>
  /^[\w./:@%+,-]+$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`;

function pageLength(chunk: string, isFirst: boolean) {
  const firstFile = isFirst ? chunk.indexOf("diff --git ") : 0;
  const file = chunk.lastIndexOf("\ndiff --git ") + 1;
  if (file > Math.max(0, firstFile)) return file;
  const hunk = chunk.lastIndexOf("\n@@ ") + 1;
  if (hunk > chunk.length / 2) return hunk;
  return chunk.lastIndexOf("\n") + 1 || chunk.length;
}

export function outputPage(
  text: string,
  from: number,
  command: string,
  lead = "",
) {
  if (from > 0 && from >= text.length)
    throw new Error(
      `--from ${String(from)} is past the end of the output, ${String(text.length)} characters. Read it again without --from.`,
    );
  const next = (offset: number) =>
    `\nRest of the output: ${command} --from ${String(offset)}`;
  const lastLine = next(text.length).length;
  const pnpmLine = lastLine;
  const room = MAX_OUTPUT - pnpmLine - lead.length - lastLine;
  if (room < MIN_PAGE)
    throw new Error("The named paths are too long to print: name fewer.");
  if (from + room >= text.length) return lead + text.slice(from);
  const end = from + pageLength(text.slice(from, from + room), from === 0);
  return lead + text.slice(from, end) + next(end);
}
