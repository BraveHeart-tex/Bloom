import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { more } from "./story.ts";

const taps = ["Cycle phase"];

export function LineMorePhase() {
  return <DraftToday scene={more} look={cycleLine} taps={taps} />;
}
