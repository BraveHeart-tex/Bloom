import { PeriodHistory } from "./draft-history.tsx";
import { DraftInsights, NoSymptoms } from "./draft-insights.tsx";
import { shortHistory } from "./history.ts";

export function GlanceNoSymptoms() {
  return (
    <DraftInsights history={shortHistory} isBelowSummaries>
      <PeriodHistory history={shortHistory} />
      <NoSymptoms />
    </DraftInsights>
  );
}
