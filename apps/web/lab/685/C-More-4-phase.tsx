import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { more } from "./story.ts";

const taps = ["Cycle phase"];

export function PlaceMorePhase() {
  return <DraftToday scene={more} look={inPlace} taps={taps} />;
}
