import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { starting } from "./story.ts";

const taps = ["How this is estimated"];

export function PlainExplainStarting() {
  return <DraftToday scene={starting} look={plainAnswer} taps={taps} />;
}
