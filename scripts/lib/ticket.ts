export function sections(body: string) {
  const found: { name: string; lines: string[] }[] = [];
  const preamble: string[] = [];
  const prose: string[] = [];
  let fenced = false;
  for (const line of body.split(/\r\n|\n|\r/)) {
    const fence = /^\s*(?:```|~~~)/.test(line);
    if (fence) fenced = !fenced;
    if (!fenced && !fence) prose.push(line);
    const heading = fenced ? null : /^## +(.+?)\s*$/.exec(line);
    if (heading?.[1]) found.push({ name: heading[1], lines: [] });
    else (found.at(-1)?.lines ?? preamble).push(line);
  }
  return { preamble, found, prose };
}

export const frameId = /\b\d+·[A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*/g;

const freeText = /[\p{L}\p{N}]/u;
export const stateColumns = [
  {
    name: "Account",
    valid: /^(?:none|open|revoked)$/,
    allowed: "none, open or revoked",
  },
  {
    name: "Session",
    valid: /^(?:signed-in|signed-out|revoked)$/,
    allowed: "signed-in, signed-out or revoked",
  },
  {
    name: "Connection",
    valid: /^(?:online|offline)$/,
    allowed: "online or offline",
  },
  {
    name: "URL",
    valid: /^\/(?!\/)\S*$/,
    allowed: "a path starting with /, such as /?sign-in=failed",
  },
  {
    name: "Data",
    valid: freeText,
    allowed: "none, or the synthetic history, reference date and settings",
  },
  {
    name: "Action",
    valid: freeText,
    allowed: "none, or the steps that reach the state",
  },
  {
    name: "Known differences",
    valid: freeText,
    allowed: "none, or each accepted difference from the app",
  },
];

export function tables(lines: readonly string[]) {
  const found: string[][][] = [];
  let open = false;
  for (const line of lines) {
    const row = /^\s*\|(.*?)(?:(?<!\\)\|)?\s*$/.exec(line)?.[1];
    if (row !== undefined) {
      if (!open) found.push([]);
      found
        .at(-1)
        ?.push(
          row
            .split(/(?<!\\)\|/)
            .map((cell) => cell.trim().replace(/^`(.*)`$/, "$1")),
        );
    }
    open = row !== undefined;
  }
  return found;
}

export const isSeparator = (row: readonly string[]) =>
  row.every((cell) => /^:?-+:?$/.test(cell));

export function stateRowProblems(
  frame: string,
  header: readonly string[],
  row: readonly string[],
) {
  return stateColumns.flatMap(({ name, valid, allowed }) => {
    const value = row[header.indexOf(name)] ?? "";
    if (valid.test(value)) return [];
    const problem = freeText.test(value)
      ? `the unknown ${name} "${value}"`
      : `no ${name}`;
    return [`The frame ${frame} has ${problem}; write ${allowed}.`];
  });
}
