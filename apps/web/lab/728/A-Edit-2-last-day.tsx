import { DraftSheet } from "./draft-sheet.tsx";
import { editLastDay } from "./story.ts";

export function BandEditLastDay() {
  return <DraftSheet scene={editLastDay} />;
}
