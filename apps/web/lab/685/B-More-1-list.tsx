import { DraftToday } from "./draft-today.tsx";
import { cycleLine } from "./looks.tsx";
import { more } from "./story.ts";

export function LineMoreList() {
  return <DraftToday scene={more} look={cycleLine} />;
}
