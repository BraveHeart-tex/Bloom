import { sideBySide } from "./directions.tsx";
import { DraftDay } from "./draft-day.tsx";

export function SideBySideEmpty() {
  return <DraftDay {...sideBySide} startsAt="symptoms" />;
}
