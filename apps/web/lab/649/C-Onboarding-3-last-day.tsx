import { AllInView } from "./all-in-view.tsx";
import { recent, recordedRecent } from "./story.ts";

export function InViewLastDay() {
  return <AllInView account={recordedRecent} step="period" start={recent} />;
}
