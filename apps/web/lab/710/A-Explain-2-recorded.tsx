import { DraftToday } from "./draft-today.tsx";
import { farAway } from "./story.ts";

const taps = ["How this is estimated"];

export function ExplainRecorded() {
  return <DraftToday scene={farAway} taps={taps} />;
}
