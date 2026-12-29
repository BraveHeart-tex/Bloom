import { logged } from "./days.ts";
import { DraftDayDetail } from "./draft-day.tsx";

export function DockedEditorLogged() {
  return <DraftDayDetail direction="C" {...logged} />;
}
