import ts from "typescript";

const roots = new Set(["test", "it"]);
const modifiers = new Set([
  "concurrent",
  "each",
  "fail",
  "fails",
  "fixme",
  "for",
  "only",
  "runIf",
  "sequential",
  "skip",
  "skipIf",
  "todo",
]);

function declares(callee: ts.Expression): boolean {
  if (ts.isIdentifier(callee)) return roots.has(callee.text);
  if (ts.isPropertyAccessExpression(callee))
    return modifiers.has(callee.name.text) && declares(callee.expression);
  if (ts.isCallExpression(callee)) return declares(callee.expression);
  if (ts.isTaggedTemplateExpression(callee)) return declares(callee.tag);
  return false;
}

const isBody = (argument: ts.Expression) =>
  !ts.isStringLiteralLike(argument) &&
  !ts.isTemplateExpression(argument) &&
  !ts.isNumericLiteral(argument) &&
  !ts.isObjectLiteralExpression(argument);

export function countTests(path: string, text: string) {
  let count = 0;
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.arguments.slice(1).some(isBody) &&
      declares(node.expression)
    )
      count++;
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(path, text, ts.ScriptTarget.Latest));
  return count;
}
