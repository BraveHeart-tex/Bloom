import { DraftToday } from "./draft-today.tsx";
import { moreLuteal } from "./story.ts";

const taps = ["Cycle phase"];

export function PlainMoreLuteal() {
  return <DraftToday scene={moreLuteal} taps={taps} />;
}
