import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { noLastDay } from "./story.ts";

export function LineTodayNoLastDay() {
  return <DraftToday scene={noLastDay} look={cycleLine} />;
}
