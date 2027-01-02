import { cleanup, render } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import axe from "axe-core";
import { MotionGlobalConfig } from "motion/react";
import type { ReactNode } from "react";
import { onTestFinished } from "vitest";
import {
  describeViolations,
  outsideFocusGuards,
} from "./describe-violations.ts";

const rulesNeedingLayout = ["color-contrast", "scrollable-region-focusable"];
const rulesForWholePages = ["region"];

const rules = Object.fromEntries(
  [...rulesNeedingLayout, ...rulesForWholePages].map((rule) => [
    rule,
    { enabled: false },
  ]),
);

export function renderComponent(ui: ReactNode) {
  MotionGlobalConfig.skipAnimations = true;
  onTestFinished(cleanup);
  const user = userEvent.setup({ delay: null });
  const { container, rerender } = render(ui);
  return {
    user,
    rerender,
    expectAccessible: async () => {
      const { violations } = await axe.run(
        { include: container.ownerDocument.body, ...outsideFocusGuards },
        { rules },
      );
      if (violations.length)
        throw new Error(describeViolations(violations).join("\n"));
    },
  };
}
