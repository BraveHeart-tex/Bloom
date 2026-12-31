import { PeriodHistory } from "./draft-history.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { Symptoms } from "./draft-symptoms.tsx";
import { longHistory, symptomRecords } from "./history.ts";

export function GlanceHistoryEarlier() {
  return (
    <DraftInsights history={longHistory}>
      <PeriodHistory history={longHistory} isOpened yearAtFirst={1} />
      <Symptoms records={symptomRecords} />
    </DraftInsights>
  );
}
