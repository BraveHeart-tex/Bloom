import { QuietSheet } from "./quiet-sheet.tsx";
import { recent, recordedRecent } from "./story.ts";

export function QuietLastDay() {
  return <QuietSheet account={recordedRecent} step="period" start={recent} />;
}
