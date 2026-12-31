import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { morePassed } from "./story.ts";

export function LineMorePassed() {
  return <DraftToday scene={morePassed} look={cycleLine} />;
}
