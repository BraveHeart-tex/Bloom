import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { morePassed } from "./story.ts";

const taps = ["Cycle phase"];

export function PlaceMorePassedPhase() {
  return <DraftToday scene={morePassed} look={inPlace} taps={taps} />;
}
