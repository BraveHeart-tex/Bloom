import type { StepSeeds } from "../lib/seeds.ts";
import { build } from "./build.ts";
import { bundleCheck } from "./bundle-check.ts";
import { format } from "./format.ts";
import { install } from "./install.ts";
import { knip } from "./knip.ts";
import { lint } from "./lint.ts";
import { test } from "./test.ts";
import { typecheck } from "./typecheck.ts";

/**
 * Every `pnpm verify` step's seeds, in verify order. A new step adds a module beside these and
 * registers it here.
 */
export const registry: readonly StepSeeds[] = [
  install,
  format,
  typecheck,
  lint,
  knip,
  build,
  bundleCheck,
  test,
];
