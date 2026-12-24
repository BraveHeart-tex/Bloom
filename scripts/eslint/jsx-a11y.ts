import type { Linter } from "eslint";
// @ts-expect-error the package ships no types, and @types/eslint-plugin-jsx-a11y installs a second ESLint
import plugin from "eslint-plugin-jsx-a11y";

export const jsxA11yRecommended = (
  plugin as { flatConfigs: { recommended: Linter.Config } }
).flatConfigs.recommended;
