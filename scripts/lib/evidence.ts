export function evidenceRange(lines: readonly string[]) {
  const heading = lines.findIndex((line) =>
    /^## Evidence[ \t]*\r?$/.test(line),
  );
  if (heading < 0) return undefined;
  const next = lines.findIndex(
    (line, index) => index > heading && /^#{1,2}[ \t]/.test(line),
  );
  return { start: heading + 1, end: next < 0 ? lines.length : next };
}
