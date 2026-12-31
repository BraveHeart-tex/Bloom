import { DraftToday } from "./draft-today.tsx";
import { morePassed } from "./story.ts";

const taps = ["Ovulation"];

export function PlainMorePassedOvulation() {
  return <DraftToday scene={morePassed} taps={taps} />;
}
