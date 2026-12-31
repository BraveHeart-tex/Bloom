import { BuiltToday } from "./built-today.tsx";
import { recordedAhead } from "./story.ts";

export function TwoDatesToday() {
  return <BuiltToday account={recordedAhead} />;
}
