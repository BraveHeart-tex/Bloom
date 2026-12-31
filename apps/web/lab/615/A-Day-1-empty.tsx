import { threeAcross } from "./directions.tsx";
import { DraftDay } from "./draft-day.tsx";

export function ThreeAcrossEmpty() {
  return <DraftDay {...threeAcross} startsAt="symptoms" />;
}
