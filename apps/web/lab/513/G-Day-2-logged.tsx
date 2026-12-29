import { logged } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OpenCardsLogged() {
  return <DraftDayDetail direction="G" {...logged} />;
}
