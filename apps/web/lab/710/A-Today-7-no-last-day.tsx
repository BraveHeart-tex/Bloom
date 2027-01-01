import { ShippedToday } from "./shipped-today.tsx";
import { noLastDay } from "./story.ts";

export function SentenceNoLastDay() {
  return <ShippedToday scene={noLastDay} />;
}
