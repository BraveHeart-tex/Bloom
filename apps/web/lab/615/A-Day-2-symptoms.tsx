import { threeAcross, severalSymptoms } from "./directions.tsx";
import { DraftDay } from "./draft-day.tsx";

export function ThreeAcrossSymptoms() {
  return <DraftDay {...threeAcross} {...severalSymptoms} />;
}
