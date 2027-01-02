import { DraftSheet } from "./draft-sheet.tsx";
import { recordAhead } from "./story.ts";

export function BandDaysAhead() {
  return <DraftSheet scene={recordAhead} />;
}
