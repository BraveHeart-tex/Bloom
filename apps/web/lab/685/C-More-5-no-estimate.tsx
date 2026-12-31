import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { moreWithout } from "./story.ts";

export function PlaceMoreNoEstimate() {
  return <DraftToday scene={moreWithout} look={inPlace} />;
}
