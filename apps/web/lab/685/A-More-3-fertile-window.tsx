import { DraftToday } from "./draft-today.tsx";
import { more } from "./story.ts";

const taps = ["Fertile window"];

export function PlainMoreFertileWindow() {
  return <DraftToday scene={more} taps={taps} />;
}
