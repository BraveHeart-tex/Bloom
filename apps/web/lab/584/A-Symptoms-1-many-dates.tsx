import { ExpandingSymptoms } from "./draft-expand.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { shortHistory, symptomRecords } from "./history.ts";

export function ExpandSymptomsMany() {
  return (
    <DraftInsights history={shortHistory} isBelowSummaries>
      <ExpandingSymptoms records={symptomRecords} opened="cramps-pain" />
    </DraftInsights>
  );
}
