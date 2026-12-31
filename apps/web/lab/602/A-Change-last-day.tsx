import { BuiltToday } from "./built-today.tsx";
import { recordedAhead } from "./story.ts";

const taps = ["Change last day"];

export function ChangeLastDayFrame() {
  return <BuiltToday account={recordedAhead} taps={taps} />;
}
