import { DraftToday } from "./draft-today.tsx";
import { starting } from "./story.ts";

const taps = ["How this is estimated"];

export function ExplainStarting() {
  return <DraftToday scene={starting} taps={taps} />;
}
