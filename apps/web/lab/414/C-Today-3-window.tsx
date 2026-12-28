import { DraftTodayWindow } from "./draft-today.tsx";
import { quietYear } from "./looks.ts";

export function QuietYearToday() {
  return <DraftTodayWindow headline={quietYear.headline} />;
}
