import { BuiltCalendar } from "../602/built-tab.tsx";
import { accountOf, onlyToday } from "./scenes.ts";

const account = {
  ...accountOf(onlyToday),
  observePeriods: () => () => undefined,
};

export function MarksLoading() {
  return <BuiltCalendar account={account} />;
}
