import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { noLastDayPassed } from "./story.ts";

export function PlainTodayNoLastDayPassed() {
  return <DraftToday scene={noLastDayPassed} look={plainAnswer} />;
}
