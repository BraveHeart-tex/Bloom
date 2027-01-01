import { DraftToday } from "./draft-today.tsx";
import { noLastDay } from "./story.ts";

export function SentenceNoLastDay() {
  return <DraftToday scene={noLastDay} />;
}
