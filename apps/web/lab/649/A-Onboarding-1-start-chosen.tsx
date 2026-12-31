import { QuietSheet } from "./quiet-sheet.tsx";
import { nothingRecorded, recent } from "./story.ts";

export function QuietStartChosen() {
  return <QuietSheet account={nothingRecorded} step="start" opensOn={recent} />;
}
