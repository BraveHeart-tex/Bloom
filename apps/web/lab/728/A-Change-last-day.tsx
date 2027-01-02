import { DraftSheet } from "./draft-sheet.tsx";
import { changeLastDay } from "./story.ts";

export function BandChangeLastDay() {
  return <DraftSheet scene={changeLastDay} />;
}
