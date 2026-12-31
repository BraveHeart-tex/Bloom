import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { noLastDayPassed } from "./story.ts";

export function PlaceTodayNoLastDayPassed() {
  return <DraftToday scene={noLastDayPassed} look={inPlace} />;
}
