import { TwoDates } from "./draft-two-dates.tsx";
import { lastDay } from "./story.ts";

export function TwoDatesFilled() {
  return <TwoDates end={lastDay} />;
}
