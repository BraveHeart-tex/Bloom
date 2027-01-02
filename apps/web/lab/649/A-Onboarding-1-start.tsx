import { QuietSheet } from "./quiet-sheet.tsx";
import { nothingYet } from "./story.ts";

export function QuietStart() {
  return <QuietSheet account={nothingYet} step="start" />;
}
