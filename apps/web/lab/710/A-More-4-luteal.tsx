import { DraftToday } from "./draft-today.tsx";
import { countdown } from "./story.ts";

const taps = ["Cycle phase"];

export function MoreLuteal() {
  return <DraftToday scene={countdown} taps={taps} />;
}
