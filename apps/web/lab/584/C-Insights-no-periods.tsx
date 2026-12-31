import { SymptomDays } from "./draft-strips.tsx";
import { DraftInsights, NoPeriods } from "./draft-insights.tsx";
import { symptomRecords } from "./history.ts";

export function StripsNoPeriods() {
  return (
    <DraftInsights history={[]}>
      <NoPeriods hasSymptoms />
      <SymptomDays records={symptomRecords} />
    </DraftInsights>
  );
}
