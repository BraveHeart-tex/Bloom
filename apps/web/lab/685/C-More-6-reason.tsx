import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { moreWithout } from "./story.ts";

const taps = ["Ovulation"];

export function PlaceMoreReason() {
  return <DraftToday scene={moreWithout} look={inPlace} taps={taps} />;
}
