import type { StepSeeds } from "../lib/seeds.ts";
import { artifactCheck } from "./artifact-check.ts";
import { browserTests } from "./browser-tests.ts";
import { build } from "./build.ts";
import { bundleCheck } from "./bundle-check.ts";
import { format } from "./format.ts";
import { install } from "./install.ts";
import { knip } from "./knip.ts";
import { linksCheck } from "./links-check.ts";
import { lint } from "./lint.ts";
import { outboundCheck } from "./outbound-check.ts";
import { test } from "./test.ts";
import { typesCheck } from "./types-check.ts";
import { typecheck } from "./typecheck.ts";

export const registry: readonly StepSeeds[] = [
  install,
  format,
  linksCheck,
  typecheck,
  typesCheck,
  lint,
  knip,
  build,
  bundleCheck,
  artifactCheck,
  outboundCheck,
  test,
  browserTests,
];
