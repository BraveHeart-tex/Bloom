import { DraftDay } from "./draft-day.tsx";

export function FourAcrossMoods() {
  return (
    <DraftDay moods={["calm", "sensitive", "mood-swings"]} startsAt="mood" />
  );
}
