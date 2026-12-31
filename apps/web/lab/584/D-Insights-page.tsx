import { PeriodHistory } from "./draft-history.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { Symptoms } from "./draft-symptoms.tsx";
import { shortHistory, symptomRecords } from "./history.ts";

export function GlancePage() {
  return (
    <DraftInsights history={shortHistory}>
      <PeriodHistory history={shortHistory} />
      <Symptoms records={symptomRecords} />
    </DraftInsights>
  );
}
