import { ExpandingHistory, ExpandingSymptoms } from "./draft-expand.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { longHistory, symptomRecords } from "./history.ts";

export function ExpandHistoryLong() {
  return (
    <DraftInsights history={longHistory} isBelowSummaries>
      <ExpandingHistory history={longHistory} />
      <ExpandingSymptoms records={symptomRecords} />
    </DraftInsights>
  );
}
