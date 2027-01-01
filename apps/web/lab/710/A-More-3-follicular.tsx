import { DraftToday } from "./draft-today.tsx";
import { farAway } from "./story.ts";

const taps = ["Cycle phase"];

export function MoreFollicular() {
  return <DraftToday scene={farAway} taps={taps} />;
}
