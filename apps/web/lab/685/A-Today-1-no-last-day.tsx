import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { noLastDay } from "./story.ts";

export function PlainTodayNoLastDay() {
  return <DraftToday scene={noLastDay} look={plainAnswer} />;
}
