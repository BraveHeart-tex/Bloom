import { DraftSheet } from "./draft-sheet.tsx";
import { addLastDayRefused } from "./story.ts";

export function BandAddLastDayRefused() {
  return <DraftSheet scene={addLastDayRefused} />;
}
