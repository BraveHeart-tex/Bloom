import { AllInView } from "./all-in-view.tsx";
import { recent, recordedRecent } from "./story.ts";

export function InViewNotSaved() {
  return (
    <AllInView
      account={recordedRecent}
      step="period"
      start={recent}
      hasFailed
    />
  );
}
