import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { noLastDayPassed } from "./story.ts";

export function LineTodayNoLastDayPassed() {
  return <DraftToday scene={noLastDayPassed} look={cycleLine} />;
}
