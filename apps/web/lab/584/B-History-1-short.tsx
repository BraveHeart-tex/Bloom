import { HistoryInSheet, SymptomsInSheet } from "./draft-sheets.tsx";
import { DraftInsights } from "./draft-insights.tsx";
import { shortHistory, symptomRecords } from "./history.ts";

export function SheetsHistoryShort() {
  return (
    <DraftInsights history={shortHistory}>
      <HistoryInSheet history={shortHistory} isOpened />
      <SymptomsInSheet records={symptomRecords} />
    </DraftInsights>
  );
}
