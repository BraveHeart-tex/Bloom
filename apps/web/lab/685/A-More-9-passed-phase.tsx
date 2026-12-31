import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { morePassed } from "./story.ts";

const taps = ["Cycle phase"];

export function PlainMorePassedPhase() {
  return <DraftToday scene={morePassed} look={plainAnswer} taps={taps} />;
}
