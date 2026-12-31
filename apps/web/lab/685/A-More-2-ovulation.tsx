import { DraftToday } from "./draft-today.tsx";
import { more } from "./story.ts";

const taps = ["Ovulation"];

export function PlainMoreOvulation() {
  return <DraftToday scene={more} taps={taps} />;
}
