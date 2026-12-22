type RuleOutcome = [boolean, string];

export const issueScopeRule = (
  scope: string | null | undefined,
): RuleOutcome => [
  /^#[1-9]\d*$/.test(scope ?? ""),
  "Commit scope must be a GitHub issue number (e.g. #123)",
];

const attribution =
  /^(?:Co-Authored-By[ \t]*:|(?:\p{RGI_Emoji}\s*)*Generated[ \t]+with\b)/iv;

export const attributionLines = (text: string) =>
  text.split(/\r\n|\n|\r/).filter((line) => attribution.test(line.trimStart()));

export const noTrailersRule = (
  raw: string,
  parseTrailers: (message: string) => string,
): RuleOutcome => [
  attributionLines(raw).length === 0 && parseTrailers(raw).trim() === "",
  "Remove Git trailers and standalone attribution lines from the commit message",
];
