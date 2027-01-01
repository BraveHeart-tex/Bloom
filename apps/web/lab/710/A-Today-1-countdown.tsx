import { DraftToday } from "./draft-today.tsx";
import { countdown } from "./story.ts";

export function SentenceCountdown() {
  return <DraftToday scene={countdown} />;
}
