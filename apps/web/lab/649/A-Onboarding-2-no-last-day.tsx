import { QuietSheet } from "./quiet-sheet.tsx";
import { earlier, recordedEarlier } from "./story.ts";

export function QuietNoLastDay() {
  return <QuietSheet account={recordedEarlier} step="period" start={earlier} />;
}
