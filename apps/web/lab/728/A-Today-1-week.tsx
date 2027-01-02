import { countdown } from "../710/story.ts";
import { DraftWeekToday } from "./draft-week.tsx";

export function BandWeek() {
  return <DraftWeekToday scene={countdown} />;
}
