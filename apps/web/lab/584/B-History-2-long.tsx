import { HistoryInSheet, SymptomsInSheet } from "./draft-sheets.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { longHistory, symptomRecords } from "./history.ts";

export function SheetsHistoryLong() {
  return (
    <DraftInsights history={longHistory}>
      <HistoryInSheet history={longHistory} isOpened />
      <SymptomsInSheet records={symptomRecords} />
    </DraftInsights>
  );
}
