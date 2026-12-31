import { DraftToday } from "./draft-today.tsx";
import { noLastDayPassed } from "./story.ts";

export function PlainTodayNoLastDayPassed() {
  return <DraftToday scene={noLastDayPassed} />;
}
