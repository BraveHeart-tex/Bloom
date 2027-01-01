import { DraftToday } from "./draft-today.tsx";
import { countdown } from "./story.ts";

const taps = ["Ovulation"];

export function MoreNextOvulation() {
  return <DraftToday scene={countdown} taps={taps} />;
}
