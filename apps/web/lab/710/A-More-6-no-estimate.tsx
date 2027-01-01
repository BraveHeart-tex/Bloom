import { DraftToday } from "./draft-today.tsx";
import { longCycle } from "./story.ts";

export function MoreNoEstimate() {
  return <DraftToday scene={longCycle} />;
}
