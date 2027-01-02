import { DraftSheet } from "./draft-sheet.tsx";
import { addLastDay } from "./story.ts";

export function BandAddLastDay() {
  return <DraftSheet scene={addLastDay} />;
}
