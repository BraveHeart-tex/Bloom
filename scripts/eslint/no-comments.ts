import type { AST, Rule, SourceCode } from "eslint";

type Comment = AST.Program["comments"][number];

const eslintDisable = /^eslint-disable(?:-next-line|-line)?(?=\s|$)/;
const justification = /\s-{2,}\s/;
const eslintEnable = /^eslint-enable(\s|$)/;
const ownRule = "bloom/no-comments";
const tsExpectError = /^@ts-expect-error(?<reason>.*)$/s;
const legalHeader = /^!?\s*(SPDX-License-Identifier:|Copyright\s|@license\s)/;
const constraintMarker = /^CONSTRAINT:\s*\S/;

const removeMessage =
  "Code carries no comments: rename, extract a named function or constant, or move the text to a usage string or doc. Declared exceptions: `eslint-disable* -- reason`, `@ts-expect-error reason`, a legal header before any code, and `CONSTRAINT: ...` for an essential constraint the code cannot express.";

function body(comment: Comment): string {
  if (comment.type === "Line") {
    return comment.value.trim();
  }
  return comment.value
    .split("\n")
    .map((line) => line.replace(/^\s*\*?\s?/, ""))
    .join("\n")
    .trim();
}

function precedesCode(comment: Comment, sourceCode: SourceCode): boolean {
  return sourceCode.getTokenBefore(comment) === null;
}

type Verdict = "allowed" | "directiveWithoutReason" | "nameRules" | "remove";

function judgeDisable(directive: string): Verdict {
  const [named = "", ...reason] = directive.split(justification);
  const rules = named
    .replace(eslintDisable, "")
    .split(/[\s,]+/)
    .filter((rule) => rule !== "");
  if (rules.length === 0 || rules.includes(ownRule)) return "nameRules";
  return reason.join(" ").trim() === "" ? "directiveWithoutReason" : "allowed";
}

function judge(comment: Comment, sourceCode: SourceCode): Verdict {
  const directive = comment.value.trim();
  if (eslintDisable.test(directive)) return judgeDisable(directive);
  if (eslintEnable.test(directive)) return "allowed";
  const text = body(comment);
  const expectError = tsExpectError.exec(text);
  if (expectError) {
    return (expectError.groups?.reason ?? "").trim().length >= 3
      ? "allowed"
      : "directiveWithoutReason";
  }
  if (legalHeader.test(text) && precedesCode(comment, sourceCode)) {
    return "allowed";
  }
  if (constraintMarker.test(text)) {
    return "allowed";
  }
  return "remove";
}

export const noComments: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Disallow code comments outside the declared exceptions.",
    },
    schema: [],
    messages: {
      remove: removeMessage,
      directiveWithoutReason:
        "Give this directive its reason: `eslint-disable-next-line rule -- why` or `@ts-expect-error why`.",
      nameRules:
        "Name the rules this directive disables, other than bloom/no-comments: its exceptions are a fixed list, never a disable.",
    },
  },
  create(context) {
    return {
      Program() {
        const { sourceCode } = context;
        for (const comment of sourceCode.getAllComments()) {
          const verdict = judge(comment, sourceCode);
          if (verdict !== "allowed" && comment.loc) {
            context.report({ loc: comment.loc, messageId: verdict });
          }
        }
      },
    };
  },
};
