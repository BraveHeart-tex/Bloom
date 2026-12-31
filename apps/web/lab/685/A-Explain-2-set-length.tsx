import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { setLength } from "./story.ts";

const taps = ["How this is estimated"];

export function PlainExplainSetLength() {
  return <DraftToday scene={setLength} look={plainAnswer} taps={taps} />;
}
