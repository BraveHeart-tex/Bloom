import { DraftCalendar } from "./draft-calendar.tsx";
import { underWay } from "./ovulation.ts";

export function LineUnderWay() {
  return <DraftCalendar month={underWay} look="line" />;
}
