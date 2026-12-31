import { DraftToday } from "./draft-today.tsx";
import { inPlace } from "./looks.tsx";
import { starting } from "./story.ts";

const taps = ["How this is estimated"];

export function PlaceExplainStarting() {
  return <DraftToday scene={starting} look={inPlace} taps={taps} />;
}
