import { DraftToday } from "./draft-today.tsx";
import { morePassed } from "./story.ts";

const taps = ["Fertile window"];

export function PlainMorePassedFertileWindow() {
  return <DraftToday scene={morePassed} taps={taps} />;
}
