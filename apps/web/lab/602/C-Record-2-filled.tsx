import { DatesOnWheel } from "./draft-date-wheel.tsx";
import { lastDay } from "./story.ts";

export function WheelDatesFilled() {
  return <DatesOnWheel filled={lastDay} opensOnEnd />;
}
