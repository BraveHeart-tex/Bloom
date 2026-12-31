import { BuiltExplanation } from "./built-explanation.tsx";
import { recorded } from "./story.ts";

const basis = {
  kind: "recorded-cycles",
  count: 5,
  mean: 29,
  shortest: 27,
  longest: 33,
} as const;

export function PlainExplainRecorded() {
  return <BuiltExplanation scene={recorded} basis={basis} />;
}
