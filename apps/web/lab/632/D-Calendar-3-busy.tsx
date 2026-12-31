import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, busyMonth } from "./scenes.ts";

const account = accountOf(busyMonth);

export function MarksBusy() {
  return <BuiltCalendar account={account} />;
}
