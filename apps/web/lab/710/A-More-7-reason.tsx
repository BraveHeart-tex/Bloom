import { DraftToday } from "./draft-today.tsx";
import { longCycle } from "./story.ts";

const taps = ["Ovulation"];

export function MoreReason() {
  return <DraftToday scene={longCycle} taps={taps} />;
}
