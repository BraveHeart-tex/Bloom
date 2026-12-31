import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { recorded } from "./story.ts";

const taps = ["How this is estimated"];

export function PlaceExplainRecorded() {
  return <DraftToday scene={recorded} look={inPlace} taps={taps} />;
}
