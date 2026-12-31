import { DraftToday } from "./draft-today.tsx";
import { moreWithout } from "./story.ts";

const taps = ["Ovulation"];

export function PlainMoreReason() {
  return <DraftToday scene={moreWithout} taps={taps} />;
}
