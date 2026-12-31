import { BuiltExplanation } from "./built-explanation.tsx";
import { starting } from "./story.ts";

const basis = { kind: "starting-cycle" } as const;

export function PlainExplainStarting() {
  return <BuiltExplanation scene={starting} basis={basis} />;
}
