import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { recorded } from "./story.ts";

const taps = ["How this is estimated"];

export function PlainExplainRecorded() {
  return <DraftToday scene={recorded} look={plainAnswer} taps={taps} />;
}
