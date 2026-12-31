import { AllInView } from "./all-in-view.tsx";
import { nothingRecorded } from "./story.ts";

export function InViewStart() {
  return <AllInView account={nothingRecorded} step="start" />;
}
