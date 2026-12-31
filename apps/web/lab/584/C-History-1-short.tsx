import { StripHistory, SymptomDays } from "./draft-strips.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { shortHistory, symptomRecords } from "./history.ts";

export function StripsHistoryShort() {
  return (
    <DraftInsights history={shortHistory} isBelowSummaries>
      <StripHistory history={shortHistory} />
      <SymptomDays records={symptomRecords} />
    </DraftInsights>
  );
}
