import { sideBySide, severalMoods } from "./directions.tsx";
import { DraftDay } from "./draft-day.tsx";

export function SideBySideMoods() {
  return <DraftDay {...sideBySide} {...severalMoods} />;
}
