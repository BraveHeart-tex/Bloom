import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { more } from "./story.ts";

export function PlaceMoreList() {
  return <DraftToday scene={more} look={inPlace} />;
}
