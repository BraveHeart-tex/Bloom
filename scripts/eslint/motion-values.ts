import { readFileSync } from "node:fs";
import type { Rule, Scope, SourceCode } from "eslint";

type Node = NonNullable<Parameters<SourceCode["getText"]>[0]>;

const configPath = "apps/web/src/motion/motion-values.ts";
const cssPath = "apps/web/src/app/app.css";
const css = readFileSync(new URL(`../../${cssPath}`, import.meta.url), "utf8");

const tokens = (namespace: string) =>
  new Set(
    [...css.matchAll(new RegExp(`^\\s*--${namespace}-([\\w-]+):`, "gm"))].map(
      ([, name]) => name,
    ),
  );

const durations = tokens("transition-duration");
const easings = tokens("ease");

const time = /(?<![a-z\d.])(?:\d+|\d*\.\d+)m?s(?![a-z\d])/i;
const easingFunction = /(?<![\w-])(?:cubic-bezier|linear|steps)\(/;
const easingKeyword =
  /(?<![\w-])(?:ease(?:-in)?(?:-out)?|linear|step-start|step-end)(?![\w-])/;
const utility =
  /^(?:.*:)?!?(?<name>duration|delay|ease|animate)-(?<value>[^:]*)$/;

function isOwnMotion(word: string): boolean {
  if (time.test(word) || easingFunction.test(word)) return true;
  const { name, value = "" } = utility.exec(word)?.groups ?? {};
  if (name === undefined) return false;
  if (/^[[(]/.test(value)) return name === "ease" && easingKeyword.test(value);
  if (name === "animate") return value !== "none";
  if (name === "ease") return value !== "initial" && !easings.has(value);
  return value !== "0" && !durations.has(value);
}

const ownWord = (text: string) => text.split(/\s+/).find(isOwnMotion);

const transitionKey =
  /^(?:duration|visualDuration|delay|bounce|stiffness|damping|mass|ease|easing|repeatDelay|delayChildren|staggerChildren|(?:transition|animation)(?:Duration|Delay|TimingFunction)?)$/;
const motionType = /^(?:spring|tween|inertia)$/;
const motionPackage = /^(?:framer-)?motion(?:[/-]|$)/;
const easingImport =
  /^(?:spring|cubicBezier|steps|(?:ease|circ|back)[IO]\w*|anticipate)$/;

function operands(node: Node, scope: Scope.Scope): (Node | null)[] {
  if (node.type === "ArrayExpression") return node.elements;
  if (node.type === "UnaryExpression") return [node.argument];
  if (node.type === "BinaryExpression" || node.type === "LogicalExpression") {
    return [node.left, node.right];
  }
  if (node.type === "ConditionalExpression") {
    return [node.consequent, node.alternate];
  }
  if (node.type !== "Identifier") return [];
  const definition = scope.references.find(
    ({ identifier }) => identifier === node,
  )?.resolved?.defs[0];
  const init = definition?.type === "Variable" && definition.node.init;
  return init && init.type === "Literal" ? [init] : [];
}

function hasOwnValue(node: Node, scope: Scope.Scope): boolean {
  if (node.type !== "Literal") {
    return operands(node, scope).some(
      (operand) => operand !== null && hasOwnValue(operand, scope),
    );
  }
  return typeof node.value === "string"
    ? ownWord(node.value) === undefined
    : typeof node.value === "number" && node.value !== 0;
}

const unrelatedText =
  "JSXAttribute[name.name=/^(d|id|href|to|alt|title|aria-.+)$/]";

export const motionValues: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow durations, springs and easings only in the shared motion config and app.css.",
    },
    schema: [],
    messages: {
      ownMotion: `Motion value in \`{{ text }}\`: use a spring from ${configPath}, or its duration-* and ease-* classes from ${cssPath}. DESIGN.md says which one to use for what.`,
    },
  },
  create(context) {
    const report = (
      node: Rule.Node,
      text = context.sourceCode.getText(node),
    ) => {
      context.report({ node, messageId: "ownMotion", data: { text } });
    };
    const checkWords = (node: Rule.Node, text: string) => {
      const word = ownWord(text);
      if (word !== undefined) report(node, word);
    };
    return {
      [`Literal:not(${unrelatedText} > Literal)`](node: Rule.Node) {
        if (node.type === "Literal" && typeof node.value === "string") {
          checkWords(node, node.value);
        }
      },
      TemplateElement(node) {
        checkWords(node, node.value.raw);
      },
      Property(node) {
        const name =
          node.key.type === "Identifier"
            ? node.key.name
            : node.key.type === "Literal"
              ? String(node.key.value)
              : "";
        const { value } = node;
        const isMotion =
          name === "type"
            ? value.type === "Literal" && motionType.test(String(value.value))
            : name === "transition" || name === "animation"
              ? value.type === "Literal" &&
                easingKeyword.test(String(value.value)) &&
                ownWord(String(value.value)) === undefined
              : transitionKey.test(name) &&
                hasOwnValue(value, context.sourceCode.getScope(node));
        if (isMotion) report(node);
      },
      "CallExpression[callee.property.name='animate']"(node: Rule.Node) {
        if (node.type !== "CallExpression") return;
        const timing = node.arguments[1];
        if (timing?.type === "Literal" && typeof timing.value === "number") {
          report(node);
        }
      },
      ImportDeclaration(node) {
        if (!motionPackage.test(String(node.source.value))) return;
        for (const specifier of node.specifiers) {
          if (
            specifier.type === "ImportSpecifier" &&
            specifier.imported.type === "Identifier" &&
            easingImport.test(specifier.imported.name)
          ) {
            report(node, specifier.imported.name);
          }
        }
      },
    };
  },
};
