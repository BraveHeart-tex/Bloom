import { DraftInsights, NoSymptoms } from "./draft-insights.tsx";
import { shortHistory } from "./history.ts";

export function SheetsSymptomsNone() {
  return (
    <DraftInsights history={shortHistory} isBelowSummaries>
      <NoSymptoms />
    </DraftInsights>
  );
}
