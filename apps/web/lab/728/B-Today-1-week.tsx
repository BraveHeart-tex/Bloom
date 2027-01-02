import { DraftWeekToday } from "./draft-week.tsx";
import { weekAhead } from "./story.ts";

export function OutlineWeek() {
  return <DraftWeekToday scene={weekAhead} todayMark="line" />;
}
