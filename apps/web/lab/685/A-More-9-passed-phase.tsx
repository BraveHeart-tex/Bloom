import { DraftToday } from "./draft-today.tsx";
import { morePassed } from "./story.ts";

const taps = ["Cycle phase"];

export function PlainMorePassedPhase() {
  return <DraftToday scene={morePassed} taps={taps} />;
}
