import { logged } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OneListLogged() {
  return <DraftDayDetail direction="A" {...logged} />;
}
