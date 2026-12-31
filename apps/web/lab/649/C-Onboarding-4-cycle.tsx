import { AllInView } from "./all-in-view.tsx";
import { recent, recordedWithLength } from "./story.ts";

export function InViewCycle() {
  return <AllInView account={recordedWithLength} step="cycle" start={recent} />;
}
