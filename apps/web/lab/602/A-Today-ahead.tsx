import { BuiltToday } from "./built-tab.tsx";
import { recordedAhead } from "./story.ts";

export function TwoDatesToday() {
  return <BuiltToday account={recordedAhead} />;
}
