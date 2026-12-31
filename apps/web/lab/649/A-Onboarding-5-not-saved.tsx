import { QuietSheet } from "./quiet-sheet.tsx";
import { recent, recordedRecent } from "./story.ts";

export function QuietNotSaved() {
  return (
    <QuietSheet
      account={recordedRecent}
      step="period"
      start={recent}
      hasFailed
    />
  );
}
