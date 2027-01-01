import { DraftToday } from "./draft-today.tsx";
import { noLastDayLate } from "./story.ts";

export function SentenceNoLastDayLate() {
  return <DraftToday scene={noLastDayLate} />;
}
