import { DraftCalendar } from "./draft-calendar.tsx";

export function SheetUndo() {
  return (
    <DraftCalendar
      layout="list"
      day="2026-12-17"
      open="Discharge"
      answers={{ discharge: ["none-noticed"] }}
      message={{ kind: "undo", text: "Discharge set to None noticed" }}
    />
  );
}
