import { fourAcross, severalSymptoms } from "./directions.tsx";
import { DraftDay } from "./draft-day.tsx";

export function FourAcrossSymptoms() {
  return <DraftDay {...fourAcross} {...severalSymptoms} />;
}
