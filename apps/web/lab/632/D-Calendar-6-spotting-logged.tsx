import { DraftCalendar } from "./draft-calendar.tsx";
import { spottingLogged } from "./scenes.ts";

export function MarksSpottingLogged() {
  return <DraftCalendar scene={spottingLogged} />;
}
