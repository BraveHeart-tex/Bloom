import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { noLastDay } from "./story.ts";

export function PlaceTodayNoLastDay() {
  return <DraftToday scene={noLastDay} look={inPlace} />;
}
