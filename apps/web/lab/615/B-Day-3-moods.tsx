import { fourAcross, severalMoods } from "./directions.tsx";
import { DraftDay } from "./draft-day.tsx";

export function FourAcrossMoods() {
  return <DraftDay {...fourAcross} {...severalMoods} />;
}
