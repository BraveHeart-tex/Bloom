import { BuiltDay } from "./built-day.tsx";

export function FourAcrossMoods() {
  return (
    <BuiltDay
      logged={{ mood: ["calm", "sensitive", "mood-swings"] }}
      startsAt="Mood"
    />
  );
}
