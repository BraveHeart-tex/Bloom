import { cleanup, render } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import axe from "axe-core";
import type { ReactNode } from "react";
import { onTestFinished } from "vitest";

const rulesNeedingLayout = ["color-contrast", "scrollable-region-focusable"];
const rulesForWholePages = ["region"];

const rules = Object.fromEntries(
  [...rulesNeedingLayout, ...rulesForWholePages].map((rule) => [
    rule,
    { enabled: false },
  ]),
);

export function renderComponent(ui: ReactNode) {
  onTestFinished(cleanup);
  const user = userEvent.setup({ delay: null });
  const { container } = render(ui);
  return {
    user,
    expectAccessible: async () => {
      const { violations } = await axe.run(container.ownerDocument.body, {
        rules,
      });
      if (violations.length)
        throw new Error(
          violations
            .map(
              ({ id, help, nodes }) =>
                `${id}: ${help}\n${nodes.map(({ html }) => `  ${html}`).join("\n")}`,
            )
            .join("\n"),
        );
    },
  };
}
