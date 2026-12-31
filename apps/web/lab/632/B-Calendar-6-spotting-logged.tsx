import { DraftCalendar } from "./draft-calendar.tsx";
import { spottingLogged } from "./scenes.ts";

export function CutOutSpottingLogged() {
  return <DraftCalendar scene={spottingLogged} look="cutout" />;
}
