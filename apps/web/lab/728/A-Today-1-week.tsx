import { DraftWeekToday } from "./draft-week.tsx";
import { weekAhead } from "./story.ts";

export function BandWeek() {
  return <DraftWeekToday scene={weekAhead} todayMark="line" />;
}
