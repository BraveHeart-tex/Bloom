import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { more } from "./story.ts";

const taps = ["Ovulation"];

export function LineMoreOvulation() {
  return <DraftToday scene={more} look={cycleLine} taps={taps} />;
}
