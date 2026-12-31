import { DraftToday } from "./draft-today.tsx";
import { moreNotAnswered } from "./story.ts";

const taps = ["Ovulation"];

export function PlainMoreNotAnswered() {
  return <DraftToday scene={moreNotAnswered} taps={taps} />;
}
