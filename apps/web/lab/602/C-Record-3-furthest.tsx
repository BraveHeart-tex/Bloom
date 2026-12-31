import { DatesOnWheel } from "./draft-date-wheel.tsx";
import { furthest } from "./story.ts";

export function WheelDatesFurthest() {
  return <DatesOnWheel end={furthest} opensOnEnd />;
}
