import { AllInView } from "./all-in-view.tsx";
import { earlier, recordedEarlier } from "./story.ts";

export function InViewNoLastDay() {
  return <AllInView account={recordedEarlier} step="period" start={earlier} />;
}
