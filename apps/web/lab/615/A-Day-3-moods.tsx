import { threeAcross, severalMoods } from "./directions.tsx";
import { DraftDay } from "./draft-day.tsx";

export function ThreeAcrossMoods() {
  return <DraftDay {...threeAcross} {...severalMoods} />;
}
