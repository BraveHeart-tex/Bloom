import { PeriodHistory } from "./draft-history.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { Symptoms } from "./draft-symptoms.tsx";
import { shortHistory, symptomRecords } from "./history.ts";

export function GlanceHistoryShort() {
  return (
    <DraftInsights history={shortHistory}>
      <PeriodHistory history={shortHistory} isOpened />
      <Symptoms records={symptomRecords} />
    </DraftInsights>
  );
}
