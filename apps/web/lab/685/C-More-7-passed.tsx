import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { morePassed } from "./story.ts";

export function PlaceMorePassed() {
  return <DraftToday scene={morePassed} look={inPlace} />;
}
