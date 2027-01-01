import { DraftToday } from "./draft-today.tsx";
import { farAway } from "./story.ts";

const taps = ["Ovulation"];

export function MoreOvulation() {
  return <DraftToday scene={farAway} taps={taps} />;
}
