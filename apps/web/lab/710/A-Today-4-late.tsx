import { DraftToday } from "./draft-today.tsx";
import { twoDaysLate } from "./story.ts";

export function SentenceLate() {
  return <DraftToday scene={twoDaysLate} />;
}
