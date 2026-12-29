import { DraftCalendar } from "./draft-calendar.tsx";

export function TodayTile() {
  return (
    <DraftCalendar layout="list" tab="today" day="2026-12-22" open="Mood" />
  );
}
