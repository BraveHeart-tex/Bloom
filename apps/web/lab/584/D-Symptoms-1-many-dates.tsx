import { PeriodHistory } from "./draft-history.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { Symptoms } from "./draft-symptoms.tsx";
import { shortHistory, symptomRecords } from "./history.ts";

export function GlanceSymptoms() {
  return (
    <DraftInsights history={shortHistory}>
      <PeriodHistory history={shortHistory} />
      <Symptoms records={symptomRecords} opened="cramps-pain" />
    </DraftInsights>
  );
}
