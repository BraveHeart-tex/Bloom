import { DraftToday } from "./draft-today.tsx";
import { more } from "./story.ts";

const taps = ["Cycle phase"];

export function PlainMorePhase() {
  return <DraftToday scene={more} taps={taps} />;
}
