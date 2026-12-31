import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { moreWithout } from "./story.ts";

const taps = ["Ovulation"];

export function LineMoreReason() {
  return <DraftToday scene={moreWithout} look={cycleLine} taps={taps} />;
}
