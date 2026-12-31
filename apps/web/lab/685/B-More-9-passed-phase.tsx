import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { morePassed } from "./story.ts";

const taps = ["Cycle phase"];

export function LineMorePassedPhase() {
  return <DraftToday scene={morePassed} look={cycleLine} taps={taps} />;
}
