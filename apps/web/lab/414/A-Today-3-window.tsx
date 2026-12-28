import { DraftTodayWindow } from "./draft-today.tsx";
import { fitsThePhone } from "./looks.ts";

export function FitsThePhoneToday() {
  return <DraftTodayWindow headline={fitsThePhone.headline} />;
}
