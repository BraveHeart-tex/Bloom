import { fourAcross } from "./directions.tsx";
import { DraftDay } from "./draft-day.tsx";

export function FourAcrossEmpty() {
  return <DraftDay {...fourAcross} startsAt="symptoms" />;
}
