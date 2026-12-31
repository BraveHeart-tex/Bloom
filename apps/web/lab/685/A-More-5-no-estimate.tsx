import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { moreWithout } from "./story.ts";

export function PlainMoreNoEstimate() {
  return <DraftToday scene={moreWithout} look={plainAnswer} />;
}
