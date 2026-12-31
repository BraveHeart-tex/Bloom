import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { more } from "./story.ts";

const taps = ["Fertile window"];

export function PlaceMoreFertileWindow() {
  return <DraftToday scene={more} look={inPlace} taps={taps} />;
}
