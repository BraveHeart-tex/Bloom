import { Calendar } from "../src/app/calendar.tsx";
import { useHistory } from "../src/app/history.ts";
import { Insights } from "../src/app/insights.tsx";
import { Today } from "../src/app/today.tsx";
import type { AccountSession } from "../src/local";

interface TabProps {
  readonly account: AccountSession;
}

export function TodayTab({ account }: TabProps) {
  return <Today account={account} history={useHistory(account)} />;
}

export function CalendarTab({ account }: TabProps) {
  return <Calendar account={account} history={useHistory(account)} />;
}

export function InsightsTab({ account }: TabProps) {
  return <Insights account={account} history={useHistory(account)} />;
}
