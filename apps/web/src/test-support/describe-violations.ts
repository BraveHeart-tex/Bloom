import type { AxeResults } from "axe-core";

/** CONSTRAINT: in Safari, Base UI's focus guards have role="button" and no name. */
export const outsideFocusGuards = { exclude: ["[data-base-ui-focus-guard]"] };

export function describeViolations(violations: AxeResults["violations"]) {
  return violations.map(
    ({ id, help, nodes }) =>
      `${id}: ${help}\n${nodes.map(({ html }) => `  ${html}`).join("\n")}`,
  );
}
