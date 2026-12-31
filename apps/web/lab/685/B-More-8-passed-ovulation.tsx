import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { morePassed } from "./story.ts";

const taps = ["Ovulation"];

export function LineMorePassedOvulation() {
  return <DraftToday scene={morePassed} look={cycleLine} taps={taps} />;
}
