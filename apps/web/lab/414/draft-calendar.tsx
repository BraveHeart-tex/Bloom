import { webRoutes } from "@bloom/contracts/web-routes";
import { Calendar } from "../../src/app/calendar.tsx";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";

const december = accountWith({
  today: date("2026-12-22"),
  periods: [{ start: date("2026-12-01"), end: date("2026-12-05") }],
  logged: [
    { date: date("2026-12-10"), hasSpotting: true, hasOther: false },
    { date: date("2026-12-17"), hasSpotting: false, hasOther: true },
    { date: date("2026-12-18"), hasSpotting: true, hasOther: true },
  ],
});

const september = accountWith({
  today: date("2026-09-22"),
  periods: [{ start: date("2026-09-08"), end: date("2026-09-12") }],
  logged: [
    { date: date("2026-09-16"), hasSpotting: true, hasOther: false },
    { date: date("2026-09-24"), hasSpotting: false, hasOther: true },
    { date: date("2026-09-25"), hasSpotting: true, hasOther: true },
  ],
});

export function DraftCalendar({
  month,
  look,
}: {
  readonly month: "december" | "september";
  readonly look: string;
}) {
  const account = month === "december" ? december : september;
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <div className={look}>
        <Calendar account={account} />
      </div>
    </ShellFrame>
  );
}

export function TextAt150Percent() {
  return <style>{":root { font-size: 150%; }"}</style>;
}
