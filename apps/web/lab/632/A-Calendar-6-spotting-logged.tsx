import { DraftCalendar } from "./draft-calendar.tsx";
import { spottingLogged } from "./scenes.ts";

export function RingSpottingLogged() {
  return <DraftCalendar scene={spottingLogged} look="ring" />;
}
