import { DraftCalendar } from "./draft-calendar.tsx";

export function SheetSymptoms() {
  return (
    <DraftCalendar
      layout="list"
      day="2026-12-04"
      open="Symptoms"
      editing="headache"
    />
  );
}
