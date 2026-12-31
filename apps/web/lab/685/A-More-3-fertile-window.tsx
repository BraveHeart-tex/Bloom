import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { more } from "./story.ts";

const taps = ["Fertile window"];

export function PlainMoreFertileWindow() {
  return <DraftToday scene={more} look={plainAnswer} taps={taps} />;
}
