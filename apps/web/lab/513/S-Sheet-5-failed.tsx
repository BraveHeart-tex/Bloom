import { DraftCalendar } from "./draft-calendar.tsx";

export function SheetFailed() {
  return (
    <DraftCalendar
      layout="list"
      day="2026-12-17"
      open="Flow"
      answers={{ flow: "light" }}
      unsaved="light"
      message={{ kind: "failed", text: "Flow wasn’t saved" }}
    />
  );
}
