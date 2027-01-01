import { DraftToday } from "./draft-today.tsx";
import { farAway } from "./story.ts";

const taps = ["Fertile window"];

export function MoreFertileWindow() {
  return <DraftToday scene={farAway} taps={taps} />;
}
