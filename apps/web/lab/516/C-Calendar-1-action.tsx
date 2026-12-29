import { DraftCalendar } from "./draft-calendar.tsx";
import { MissingAction } from "./draft-lists.tsx";

export function HistoryListAction() {
  return <DraftCalendar month="2026-12" belowMonth={<MissingAction />} />;
}
