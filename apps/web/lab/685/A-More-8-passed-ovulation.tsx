import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { morePassed } from "./story.ts";

const taps = ["Ovulation"];

export function PlainMorePassedOvulation() {
  return <DraftToday scene={morePassed} look={plainAnswer} taps={taps} />;
}
