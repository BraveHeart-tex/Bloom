import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { setLength } from "./story.ts";

const taps = ["How this is estimated"];

export function LineExplainSetLength() {
  return <DraftToday scene={setLength} look={cycleLine} taps={taps} />;
}
