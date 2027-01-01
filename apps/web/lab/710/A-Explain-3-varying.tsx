import { DraftToday } from "./draft-today.tsx";
import { varying } from "./story.ts";

const taps = ["How this is estimated"];

export function ExplainVarying() {
  return <DraftToday scene={varying} taps={taps} />;
}
