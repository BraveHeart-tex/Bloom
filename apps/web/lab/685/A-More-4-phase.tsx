import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { more } from "./story.ts";

const taps = ["Cycle phase"];

export function PlainMorePhase() {
  return <DraftToday scene={more} look={plainAnswer} taps={taps} />;
}
