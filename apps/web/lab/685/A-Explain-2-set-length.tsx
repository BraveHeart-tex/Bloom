import { BuiltExplanation } from "./built-explanation.tsx";
import { setLength } from "./story.ts";

const basis = { kind: "set-cycle-length", days: 28 } as const;

export function PlainExplainSetLength() {
  return <BuiltExplanation scene={setLength} basis={basis} />;
}
