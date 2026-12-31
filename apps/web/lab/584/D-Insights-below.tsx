import { PeriodHistory } from "./draft-history.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { Symptoms } from "./draft-symptoms.tsx";
import { shortHistory, symptomRecords } from "./history.ts";

export function GlanceBelow() {
  return (
    <DraftInsights history={shortHistory} isBelowSummaries>
      <PeriodHistory history={shortHistory} />
      <Symptoms records={symptomRecords} />
    </DraftInsights>
  );
}
