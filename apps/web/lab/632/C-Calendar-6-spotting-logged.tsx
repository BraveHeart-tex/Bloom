import { DraftCalendar } from "./draft-calendar.tsx";
import { spottingLogged } from "./scenes.ts";

export function UnderlineSpottingLogged() {
  return <DraftCalendar scene={spottingLogged} look="underline" />;
}
