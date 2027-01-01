import { DraftToday } from "./draft-today.tsx";
import { countdown } from "./story.ts";

const taps = ["Fertile window"];

export function MoreNextFertileWindow() {
  return <DraftToday scene={countdown} taps={taps} />;
}
