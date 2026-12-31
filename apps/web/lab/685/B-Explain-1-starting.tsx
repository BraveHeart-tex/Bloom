import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { starting } from "./story.ts";

const taps = ["How this is estimated"];

export function LineExplainStarting() {
  return <DraftToday scene={starting} look={cycleLine} taps={taps} />;
}
