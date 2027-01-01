import { DraftToday } from "./draft-today.tsx";
import { answered } from "./story.ts";

export function SentenceNotYet() {
  return <DraftToday scene={answered} />;
}
