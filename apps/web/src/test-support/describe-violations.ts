import type { AxeResults } from "axe-core";

export function describeViolations(violations: AxeResults["violations"]) {
  return violations.map(
    ({ id, help, nodes }) =>
      `${id}: ${help}\n${nodes.map(({ html }) => `  ${html}`).join("\n")}`,
  );
}
