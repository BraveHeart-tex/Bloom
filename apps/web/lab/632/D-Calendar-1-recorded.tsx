import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, recordedMonth } from "./scenes.ts";

const account = accountOf(recordedMonth);

export function MarksRecorded() {
  return <BuiltCalendar account={account} />;
}
