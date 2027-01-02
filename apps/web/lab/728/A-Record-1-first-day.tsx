import { DraftSheet } from "./draft-sheet.tsx";
import { recordFirstDay } from "./story.ts";

export function BandFirstDay() {
  return <DraftSheet scene={recordFirstDay} />;
}
