import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { moreWithout } from "./story.ts";

export function LineMoreNoEstimate() {
  return <DraftToday scene={moreWithout} look={cycleLine} />;
}
