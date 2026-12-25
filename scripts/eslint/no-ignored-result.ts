import type { Rule } from "eslint";
import type { Node, Program, Type } from "typescript";

type SyntaxNode = Pick<Expression, "type">;

interface TypedServices {
  readonly program: Program;
  readonly esTreeNodeToTSNodeMap: { get(node: SyntaxNode): Node };
}

interface Expression {
  readonly type: string;
  readonly argument?: Expression;
  readonly expression?: Expression;
  readonly expressions?: readonly Expression[];
  readonly right?: Expression;
  readonly consequent?: Expression;
  readonly alternate?: Expression;
}

const resultsFile = "/apps/web/src/local/results.ts";
const wrappers = new Set([
  "AwaitExpression",
  "ChainExpression",
  "TSAsExpression",
  "TSNonNullExpression",
  "TSSatisfiesExpression",
]);

const present = (...nodes: (Expression | undefined)[]): Expression[] =>
  nodes.filter((node) => node !== undefined);

function dropped(node: Expression): Expression[] {
  if (wrappers.has(node.type)) {
    return present(node.argument ?? node.expression).flatMap(dropped);
  }
  switch (node.type) {
    case "AssignmentExpression":
      return [];
    case "LogicalExpression":
      return present(node.right).flatMap(dropped);
    case "ConditionalExpression":
      return present(node.consequent, node.alternate).flatMap(dropped);
    case "SequenceExpression":
      return (node.expressions ?? []).flatMap(dropped);
    default:
      return [node];
  }
}

const isCommitted = ({ symbol }: Type): boolean =>
  (symbol as Type["symbol"] | undefined)?.name === "Committed" &&
  (symbol.declarations ?? []).some((declaration) =>
    declaration.getSourceFile().fileName.endsWith(resultsFile),
  );

export const noIgnoredResult: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {
      description: "Reject a local command whose CommandResult is never read.",
    },
    schema: [],
    messages: {
      ignored:
        "This command can be refused, and nothing reads its result: return it, assign it or switch on its `kind` (docs/adr/0011-one-way-at-each-boundary.md).",
    },
  },
  create(context) {
    const { program, esTreeNodeToTSNodeMap } = context.sourceCode
      .parserServices as unknown as TypedServices;
    const checker = program.getTypeChecker();

    const isCommandResult = (node: SyntaxNode): boolean => {
      const type = checker.getTypeAtLocation(esTreeNodeToTSNodeMap.get(node));
      const settled = checker.getAwaitedType(type) ?? type;
      return settled.isUnion() && settled.types.some(isCommitted);
    };
    const takesNothing = (callback: SyntaxNode): boolean => {
      const signatures = checker
        .getTypeAtLocation(esTreeNodeToTSNodeMap.get(callback))
        .getCallSignatures();
      return (
        signatures.length > 0 &&
        signatures.every(({ parameters }) => parameters.length === 0)
      );
    };
    const check = (expression: SyntaxNode) => {
      for (const node of dropped(expression).filter(isCommandResult)) {
        context.report({ node, messageId: "ignored" });
      }
    };

    return {
      ExpressionStatement(node) {
        check(node.expression);
      },
      UnaryExpression(node) {
        if (node.operator === "void") check(node.argument);
      },
      CallExpression({ callee, arguments: [callback] }) {
        if (
          callback !== undefined &&
          callee.type === "MemberExpression" &&
          callee.property.type === "Identifier" &&
          callee.property.name === "then" &&
          isCommandResult(callee.object) &&
          takesNothing(callback)
        ) {
          context.report({ node: callback, messageId: "ignored" });
        }
      },
    };
  },
};
