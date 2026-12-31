import { ExpandingHistory, ExpandingSymptoms } from "./draft-expand.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { shortHistory, symptomRecords } from "./history.ts";

export function ExpandHistoryShort() {
  return (
    <DraftInsights history={shortHistory} isBelowSummaries>
      <ExpandingHistory history={shortHistory} />
      <ExpandingSymptoms records={symptomRecords} />
    </DraftInsights>
  );
}
