import { QuietSheet } from "./quiet-sheet.tsx";
import { nothingRecorded } from "./story.ts";

export function QuietStart() {
  return <QuietSheet account={nothingRecorded} step="start" />;
}
