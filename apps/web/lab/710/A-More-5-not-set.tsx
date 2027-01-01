import { DraftToday } from "./draft-today.tsx";
import { contraceptionNotSet } from "./story.ts";

const taps = ["Ovulation"];

export function MoreContraceptionNotSet() {
  return <DraftToday scene={contraceptionNotSet} taps={taps} />;
}
