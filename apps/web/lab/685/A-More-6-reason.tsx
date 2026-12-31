import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { moreWithout } from "./story.ts";

const taps = ["Ovulation"];

export function PlainMoreReason() {
  return <DraftToday scene={moreWithout} look={plainAnswer} taps={taps} />;
}
