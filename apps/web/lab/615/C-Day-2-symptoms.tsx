import { sideBySide, severalSymptoms } from "./directions.tsx";
import { DraftDay } from "./draft-day.tsx";

export function SideBySideSymptoms() {
  return <DraftDay {...sideBySide} {...severalSymptoms} />;
}
