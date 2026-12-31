import { ExpandingSymptoms } from "./draft-expand.tsx";
import { DraftInsights, NoPeriods } from "./draft-insights.tsx";
import { symptomRecords } from "./history.ts";

export function ExpandNoPeriods() {
  return (
    <DraftInsights history={[]}>
      <NoPeriods hasSymptoms />
      <ExpandingSymptoms records={symptomRecords} />
    </DraftInsights>
  );
}
