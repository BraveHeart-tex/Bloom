import { fullMood } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListFullMood() {
  return <DraftDayDetail direction="A" {...fullMood} />;
}
