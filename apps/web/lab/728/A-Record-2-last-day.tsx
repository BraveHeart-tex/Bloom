import { DraftSheet } from "./draft-sheet.tsx";
import { recordLastDay } from "./story.ts";

export function BandLastDay() {
  return <DraftSheet scene={recordLastDay} />;
}
