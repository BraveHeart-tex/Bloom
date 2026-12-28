import { DraftTodayWindow } from "./draft-today.tsx";
import { oneSmallerTitle } from "./looks.ts";

export function OneSmallerTitleToday() {
  return <DraftTodayWindow headline={oneSmallerTitle.headline} />;
}
