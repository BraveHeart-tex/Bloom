import { DraftToday } from "./draft-today.tsx";
import { moreWithout } from "./story.ts";

export function PlainMoreNoEstimate() {
  return <DraftToday scene={moreWithout} />;
}
