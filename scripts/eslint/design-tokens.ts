import { readFileSync } from "node:fs";
import type { Rule } from "eslint";

const themePath = "apps/web/src/app/app.css";
const theme =
  /@theme[^{]*\{(?<body>.*?)\n\}/s.exec(
    readFileSync(new URL(`../../${themePath}`, import.meta.url), "utf8"),
  )?.groups?.body ?? "";

function tokens(namespace: string): string[] {
  const names = [
    ...theme.matchAll(
      new RegExp(`^\\s*--${namespace}-(\\w+(?:-\\w+)*):`, "gm"),
    ),
  ].map(([, name = ""]) => name);
  if (names.length === 0) {
    throw new Error(`${themePath} defines no --${namespace}-* token`);
  }
  return names;
}

const colors = [...tokens("color"), "transparent", "current", "inherit"];
const sizes = tokens("text");
const radii = tokens("radius");
const shadows = tokens("shadow");

const line = String.raw`\d+|solid|dashed|dotted|double|wavy|hidden|none`;

interface Utility {
  readonly class: RegExp;
  readonly tokens: readonly string[];
  readonly keywords: RegExp;
  readonly arbitrary: RegExp;
}

const anyArbitrary = /^[[(]/;
const arbitraryColor =
  /^(?:\(--|\[var\(|[[(]color:|\[(?!(?:thin|medium|thick|center|top|bottom|left|right)\])[a-z]+\]$)/i;

const utility = (
  name: string,
  allowed: readonly string[],
  keywords: string,
  arbitrary = arbitraryColor,
): Utility => ({
  class: new RegExp(`^(?:${name})(?:-(?<value>.+))?$`),
  tokens: allowed,
  keywords: new RegExp(`^(?:${keywords})$`),
  arbitrary,
});

const utilities = [
  utility(
    "rounded(?:-(?:[trblse]|ss|se|es|ee|tl|tr|bl|br))?",
    radii,
    "none|full",
    anyArbitrary,
  ),
  utility("shadow", [...shadows, ...colors], "none|initial", anyArbitrary),
  utility("(?:drop|inset|text)-shadow", colors, "none|initial", anyArbitrary),
  utility(
    "text",
    [...sizes, ...colors],
    "|left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip",
    anyArbitrary,
  ),
  utility(
    "bg",
    colors,
    "|none|fixed|local|scroll|auto|cover|contain|no-repeat|(?:top|bottom|left|right|center|repeat|clip|origin|blend|linear|radial|conic|gradient|size|position)(?:-.+)?",
  ),
  utility(
    "border(?:-[xytrblse])?",
    colors,
    `|${line}|collapse|separate|spacing-.+`,
  ),
  utility("outline", colors, `|${line}|offset-.+`),
  utility("(?:inset-)?ring(?:-offset)?", colors, String.raw`|\d+|inset`),
  utility("divide(?:-[xy])?", colors, `|${line}|reverse`),
  utility("decoration", colors, `|${line}|auto|from-font|slice|clone`),
  utility("fill|stroke", colors, String.raw`|none|\d+`),
  utility("accent|caret", colors, "|auto"),
  utility("from|via|to", colors, String.raw`|\d+%`),
];

const arbitraryProperty =
  /^\[(?:[\w-]*color|fill|stroke|background|font-size|border[\w-]*radius|[\w-]*shadow):/;
const rawColor =
  /(?<![a-z\d&])#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![\w-])|(?<![a-z\d-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;

function withoutVariants(word: string): string {
  let depth = 0;
  let start = 0;
  for (let index = 0; index < word.length; index += 1) {
    const character = word.charAt(index);
    if ("[(".includes(character)) depth += 1;
    else if ("])".includes(character)) depth -= 1;
    else if (character === ":" && depth === 0) start = index + 1;
  }
  return word.slice(start).replace(/^[!-]+|!$/g, "");
}

type Problem = "arbitrary" | "rawColor" | "undefinedToken";

function judge(word: string): Problem | undefined {
  if (rawColor.test(word)) return "rawColor";
  const name = withoutVariants(word);
  if (arbitraryProperty.test(name)) return "arbitrary";
  for (const { class: pattern, tokens, keywords, arbitrary } of utilities) {
    const match = pattern.exec(name);
    if (!match) continue;
    const value = (match.groups?.value ?? "").replace(
      /\/(?:[\w.%-]+|\[[^\]]*\]|\([^)]*\))$/,
      "",
    );
    if (arbitrary.test(value)) return "arbitrary";
    return anyArbitrary.test(value) ||
      tokens.includes(value) ||
      keywords.test(value)
      ? undefined
      : "undefinedToken";
  }
  return undefined;
}

const proseAttribute =
  "JSXAttribute[name.name=/^(id|htmlFor|href|to|name|type|key|role|alt|title|placeholder|aria-.+)$/]";
const colorAttribute =
  "JSXAttribute[name.name=/^(fill|stroke|color|stopColor|floodColor|lightingColor)$/]";
const styleProperty = (names: string) =>
  `JSXAttribute[name.name='style'] Property[key.name=/${names}/] > Literal.value`;
const styleKeyword =
  /^(?:none|currentcolor|inherit|transparent|0|(?:var|url)\(.*\))$/i;

const guide = "DESIGN.md says which token to use for what.";

export const designTokens: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow only the colors, text sizes, radii and shadows app.css defines.",
    },
    schema: [],
    messages: {
      rawColor: `Raw color in \`{{ word }}\`: use a color token from ${themePath}. ${guide}`,
      arbitrary: `Arbitrary value in \`{{ word }}\`: use a color, text size, radius or shadow token from ${themePath}. ${guide}`,
      undefinedToken: `No token for \`{{ word }}\` in ${themePath}, so it is not part of Bloom's look. ${guide}`,
    },
  },
  create(context) {
    const checkWords = (node: Rule.Node, text: string) => {
      for (const word of text.split(/\s+/)) {
        const messageId = judge(word);
        if (messageId) context.report({ node, messageId, data: { word } });
      }
    };
    const checkValue = (messageId: Problem) => (node: Rule.Node) => {
      if (node.type !== "Literal") return;
      const word = String(node.value);
      if (!styleKeyword.test(word) && !rawColor.test(word)) {
        context.report({ node, messageId, data: { word } });
      }
    };
    return {
      [`Literal:not(${proseAttribute} > Literal)`](node: Rule.Node) {
        if (node.type === "Literal" && typeof node.value === "string") {
          checkWords(node, node.value);
        }
      },
      TemplateElement(node) {
        checkWords(node, node.value.raw);
      },
      [`${colorAttribute} > Literal`]: checkValue("rawColor"),
      [styleProperty("([cC]olor|^fill|^stroke|^background)$")]:
        checkValue("rawColor"),
      [styleProperty("^(fontSize|borderRadius|boxShadow)$")]:
        checkValue("arbitrary"),
    };
  },
};
