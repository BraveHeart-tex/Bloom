import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { more } from "./story.ts";

const taps = ["Ovulation"];

export function PlaceMoreOvulation() {
  return <DraftToday scene={more} look={inPlace} taps={taps} />;
}
