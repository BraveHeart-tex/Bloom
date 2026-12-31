import { DraftToday } from "./draft-today.tsx";
import { moreStarting } from "./story.ts";

const taps = ["Ovulation"];

export function PlainMoreStarting() {
  return <DraftToday scene={moreStarting} taps={taps} />;
}
