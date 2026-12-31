import { SymptomDays } from "./draft-strips.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { shortHistory, symptomRecords } from "./history.ts";

export function StripsSymptomsMany() {
  return (
    <DraftInsights history={shortHistory} isBelowSummaries>
      <SymptomDays records={symptomRecords} />
    </DraftInsights>
  );
}
