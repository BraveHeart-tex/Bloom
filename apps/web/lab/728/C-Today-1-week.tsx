import { DraftWeekToday } from "./draft-week.tsx";
import { weekAhead } from "./story.ts";

export function TrackWeek() {
  return <DraftWeekToday scene={weekAhead} todayMark="word" />;
}
