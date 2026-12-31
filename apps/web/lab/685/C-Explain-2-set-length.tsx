import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { setLength } from "./story.ts";

const taps = ["How this is estimated"];

export function PlaceExplainSetLength() {
  return <DraftToday scene={setLength} look={inPlace} taps={taps} />;
}
