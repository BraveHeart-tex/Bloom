import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { recorded } from "./story.ts";

const taps = ["How this is estimated"];

export function LineExplainRecorded() {
  return <DraftToday scene={recorded} look={cycleLine} taps={taps} />;
}
