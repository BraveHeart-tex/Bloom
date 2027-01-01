import { DraftToday } from "./draft-today.tsx";
import { setLength } from "./story.ts";

const taps = ["How this is estimated"];

export function ExplainSetLength() {
  return <DraftToday scene={setLength} taps={taps} />;
}
