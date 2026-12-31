import { HistoryInSheet, SymptomsInSheet } from "./draft-sheets.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { shortHistory, symptomRecords } from "./history.ts";

export function SheetsRows() {
  return (
    <DraftInsights history={shortHistory} isBelowSummaries>
      <HistoryInSheet history={shortHistory} />
      <SymptomsInSheet records={symptomRecords} />
    </DraftInsights>
  );
}
