import { SymptomsInSheet } from "./draft-sheets.tsx";
import { DraftInsights, NoPeriods } from "./draft-insights.tsx";
import { symptomRecords } from "./history.ts";

export function SheetsNoPeriods() {
  return (
    <DraftInsights history={[]}>
      <NoPeriods hasSymptoms />
      <SymptomsInSheet records={symptomRecords} />
    </DraftInsights>
  );
}
