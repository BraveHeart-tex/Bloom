import { logged } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function OwnCardsLogged() {
  return <DraftDayDetail direction="B" {...logged} />;
}
