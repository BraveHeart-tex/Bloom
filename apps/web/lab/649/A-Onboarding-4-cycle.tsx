import { QuietSheet } from "./quiet-sheet.tsx";
import { recent, recordedWithLength } from "./story.ts";

export function QuietCycle() {
  return (
    <QuietSheet account={recordedWithLength} step="cycle" start={recent} />
  );
}
