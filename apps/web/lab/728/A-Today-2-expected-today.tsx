import { expectedToday } from "../710/story.ts";
import { DraftWeekToday } from "./draft-week.tsx";

export function BandExpectedToday() {
  return <DraftWeekToday scene={expectedToday} />;
}
