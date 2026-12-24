import type { Rule } from "eslint";

const waits = new Set(["setTimeout", "setInterval"]);
const networks = new Set([
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
]);
const globalObjects = new Set(["globalThis", "window", "self"]);
const polls = new Set(["waitFor", "waitUntil", "poll", "waitForTimeout"]);
const pollOwners = new Set(["vi", "expect", "page"]);
const libraryPolls = new Set(["waitFor", "waitForElementToBeRemoved"]);
const testFunctions = new Set(["test", "it", "describe"]);
const retryOptions = new Set(["retry", "retries"]);

const waitModule = /^(?:node:)?timers(?:\/promises)?$/;
const networkModule =
  /^(?:(?:node:)?(?:http|https|http2|net|tls|dgram)|undici)$/;
const processModule = /^(?:node:)?child_process$/;

function rootName(node: Rule.Node | undefined): string | undefined {
  let current = node as { type: string } | undefined;
  while (current !== undefined) {
    const at = current as {
      type: string;
      name?: string;
      object?: Rule.Node;
      callee?: Rule.Node;
    };
    if (at.type === "Identifier") return at.name;
    current = at.type === "MemberExpression" ? at.object : at.callee;
  }
  return undefined;
}

export const boundedTests: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep tests bounded: no real waits, polling, network, retries or processes outside the tooling tier.",
    },
    schema: [
      {
        type: "object",
        properties: { processes: { type: "boolean" } },
        additionalProperties: false,
      },
    ],
    messages: {
      wait: "`{{name}}` waits on real time: inject the clock or `sleep`, use fake timers, or await the observable event (docs/agents/testing.md).",
      poll: "`{{name}}` polls: await a `findBy` query or the observable event (docs/agents/testing.md).",
      network:
        "`{{name}}` reaches the network: inject a fake transport at the outbound edge (docs/agents/testing.md).",
      process:
        "Only the tooling tier (scripts/) spawns processes: call the module in process, or move the test (docs/agents/testing.md).",
      retry:
        "A retry hides a flaky test: fix the race it covers (docs/agents/testing.md).",
    },
  },
  create(context) {
    const [{ processes = false } = {}] = context.options as [
      { processes?: boolean }?,
    ];

    const libraryNamespaces = new Set<string>();

    const reportPoll = (node: Rule.Node, name: string) => {
      context.report({ node, messageId: "poll", data: { name } });
    };

    const reportName = (node: Rule.Node, name: string) => {
      if (waits.has(name))
        context.report({ node, messageId: "wait", data: { name } });
      else if (networks.has(name))
        context.report({ node, messageId: "network", data: { name } });
    };

    const reportModule = (node: Rule.Node, source: unknown) => {
      if (typeof source !== "string") return;
      const data = { name: source };
      if (waitModule.test(source))
        context.report({ node, messageId: "wait", data });
      else if (networkModule.test(source))
        context.report({ node, messageId: "network", data });
      else if (processModule.test(source) && !processes)
        context.report({ node, messageId: "process" });
    };

    return {
      "Program:exit"() {
        const { globalScope } = context.sourceCode.scopeManager;
        if (globalScope === null) return;
        const declaredByEnvironment = globalScope.variables
          .filter(({ defs }) => defs.length === 0)
          .flatMap(({ references }) => references);
        for (const { identifier } of new Set([
          ...globalScope.through,
          ...declaredByEnvironment,
        ]))
          reportName(identifier as Rule.Node, identifier.name);
      },
      ImportDeclaration(node) {
        reportModule(node, node.source.value);
        if (!String(node.source.value).startsWith("@testing-library/")) return;
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportNamespaceSpecifier")
            libraryNamespaces.add(specifier.local.name);
          else if (
            specifier.type === "ImportSpecifier" &&
            specifier.imported.type === "Identifier" &&
            libraryPolls.has(specifier.imported.name)
          )
            reportPoll(specifier as Rule.Node, specifier.imported.name);
        }
      },
      ImportExpression(node) {
        if (node.source.type === "Literal")
          reportModule(node, node.source.value);
      },
      MemberExpression(node) {
        if (node.property.type !== "Identifier" || node.computed) return;
        const { name } = node.property;
        if (node.object.type !== "Identifier") return;
        if (globalObjects.has(node.object.name)) reportName(node, name);
        else if (
          libraryNamespaces.has(node.object.name) &&
          libraryPolls.has(name)
        )
          reportPoll(node, `${node.object.name}.${name}`);
        else if (polls.has(name) && pollOwners.has(node.object.name))
          context.report({
            node,
            messageId: "wait",
            data: { name: `${node.object.name}.${name}` },
          });
      },
      Property(node) {
        const key = node.key.type === "Identifier" ? node.key.name : "";
        const call = node.parent.parent;
        if (
          retryOptions.has(key) &&
          call?.type === "CallExpression" &&
          testFunctions.has(rootName(call) ?? "")
        )
          context.report({ node, messageId: "retry" });
      },
    };
  },
};
