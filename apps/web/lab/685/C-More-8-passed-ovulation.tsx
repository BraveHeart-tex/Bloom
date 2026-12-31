import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { morePassed } from "./story.ts";

const taps = ["Ovulation"];

export function PlaceMorePassedOvulation() {
  return <DraftToday scene={morePassed} look={inPlace} taps={taps} />;
}
