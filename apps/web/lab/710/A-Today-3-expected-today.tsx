import { DraftToday } from "./draft-today.tsx";
import { expectedToday } from "./story.ts";

export function SentenceExpectedToday() {
  return <DraftToday scene={expectedToday} />;
}
