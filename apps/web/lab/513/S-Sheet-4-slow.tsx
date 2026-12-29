import { DraftCalendar } from "./draft-calendar.tsx";

export function SheetSlow() {
  return (
    <DraftCalendar
      layout="list"
      day="2026-12-17"
      open="Flow"
      answers={{ flow: "light" }}
      message={{ kind: "slow" }}
    />
  );
}
