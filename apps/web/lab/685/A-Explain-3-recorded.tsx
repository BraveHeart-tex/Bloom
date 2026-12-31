import { DraftToday } from "./draft-today.tsx";
import { recorded } from "./story.ts";

const taps = ["How this is estimated"];

export function PlainExplainRecorded() {
  return <DraftToday scene={recorded} taps={taps} />;
}
