import { StripHistory, SymptomDays } from "./draft-strips.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { longHistory, symptomRecords } from "./history.ts";

export function StripsHistoryLong() {
  return (
    <DraftInsights history={longHistory} isBelowSummaries>
      <StripHistory history={longHistory} />
      <SymptomDays records={symptomRecords} />
    </DraftInsights>
  );
}
