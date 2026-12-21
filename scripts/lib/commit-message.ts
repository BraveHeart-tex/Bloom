/** A commitlint rule outcome: whether the message passes, and the message shown when it does not. */
type RuleOutcome = [boolean, string];

/** The `issue-scope` rule: the scope is one GitHub issue number, such as `#123`. */
export const issueScopeRule = (
  scope: string | null | undefined,
): RuleOutcome => [
  /^#[1-9]\d*$/.test(scope ?? ""),
  "Commit scope must be a GitHub issue number (e.g. #123)",
];

const attribution =
  /^(?:Co-Authored-By[ \t]*:|(?:\p{RGI_Emoji}\s*)*Generated[ \t]+with\b)/iv;

/** The lines of `text` that are standalone attribution, such as `Co-Authored-By:` or `🤖 Generated with`. */
export const attributionLines = (text: string) =>
  text.split(/\r\n|\n|\r/).filter((line) => attribution.test(line.trimStart()));

/**
 * The `no-trailers` rule: no Git trailer, as `parseTrailers` (`git interpret-trailers --parse`)
 * finds them, and no standalone attribution line anywhere in the message.
 */
export const noTrailersRule = (
  raw: string,
  parseTrailers: (message: string) => string,
): RuleOutcome => [
  attributionLines(raw).length === 0 && parseTrailers(raw).trim() === "",
  "Remove Git trailers and standalone attribution lines from the commit message",
];
