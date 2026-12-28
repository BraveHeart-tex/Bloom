import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { CalendarIcon, MediumFlowIcon } from "#ui/icons";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";

const account = accountWith({ today: date("2026-12-22") });

const cycles = [
  { month: "Jul", days: 27, bar: "h-14" },
  { month: "Aug", days: 30, bar: "h-20" },
  { month: "Sep", days: 26, bar: "h-12" },
  { month: "Oct", days: 33, bar: "h-27" },
  { month: "Nov", days: 29, bar: "h-18" },
];

const summaries = [
  {
    name: "Period length",
    value: "5 days",
    note: "Average of 4",
    icon: <MediumFlowIcon />,
    color: "bg-butter text-butter-foreground",
  },
  {
    name: "Periods logged",
    value: "7",
    note: "Since June",
    icon: <CalendarIcon />,
    color: "bg-mint text-mint-foreground",
  },
];

const notCounted = [
  { dates: "Sep 2 to Oct 3", reason: "Spans an incomplete history gap" },
  { dates: "Period from Jun 14", reason: "Last day not recorded" },
];

export function DraftInsights({ title }: { readonly title: string }) {
  return (
    <ShellFrame account={account} path={webRoutes.insights}>
      <div className="flex min-h-14 items-center">
        <h1 className={title}>Insights</h1>
      </div>
      <section
        aria-labelledby="cycle-length"
        className="-mx-1 flex flex-col gap-4 self-stretch rounded-3xl bg-blush p-5"
      >
        <div className="flex flex-col gap-1">
          <h2
            id="cycle-length"
            className="text-md font-black text-accent-foreground"
          >
            Cycle length
          </h2>
          <p className="flex items-baseline gap-2">
            <span className="text-7xl font-black">29</span>
            <span className="text-2xl font-black">days on average</span>
          </p>
          <p className="text-sm font-bold text-muted-foreground">
            Average of 5 recorded cycles, from 26 to 33 days
          </p>
        </div>
        <ol
          aria-label="Recorded cycle lengths in days"
          className="flex min-h-46.5 gap-2.5 rounded-xl bg-card/70 p-2.5"
        >
          {cycles.map(({ month, days, bar }) => (
            <li
              key={month}
              className="flex flex-1 flex-col items-center justify-end gap-1.5"
            >
              <span className="text-sm font-black">{days}</span>
              <span
                aria-hidden="true"
                className={cn(
                  "w-full max-w-10 rounded-sm",
                  month === "Nov" ? "bg-primary" : "bg-primary/35",
                  bar,
                )}
              />
              <span className="text-2xs font-extrabold text-muted-foreground">
                {month}
              </span>
            </li>
          ))}
        </ol>
      </section>
      <div className="-mx-1 flex gap-3 self-stretch">
        {summaries.map(({ name, value, note, icon, color }) => (
          <section
            key={name}
            className="flex min-w-0 flex-1 flex-col gap-2.5 rounded-2xl bg-card p-4 shadow-card"
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex size-9 items-center [&_svg]:size-5 justify-center rounded-sm",
                color,
              )}
            >
              {icon}
            </span>
            <h2 className="text-sm font-extrabold text-muted-foreground">
              {name}
            </h2>
            <p className="flex flex-col gap-0.5">
              <span className="text-4xl leading-[1.05] font-black">
                {value}
              </span>
              <span className="text-xs font-bold text-muted-foreground">
                {note}
              </span>
            </p>
          </section>
        ))}
      </div>
      <section
        aria-labelledby="not-counted"
        className="-mx-1 flex flex-col gap-2.5 self-stretch"
      >
        <h2 id="not-counted" className="mx-1 text-xl font-black">
          Not counted
        </h2>
        <ul className="rounded-xl bg-card shadow-card">
          {notCounted.map(({ dates, reason }) => (
            <li
              key={dates}
              className="flex min-h-15.5 items-center gap-3 border-border px-3.5 py-2.5 not-first:border-t"
            >
              <span
                aria-hidden="true"
                className="h-5 w-7.5 shrink-0 rounded-full border-2 border-dotted border-muted-foreground"
              />
              <span className="flex flex-col gap-0.5">
                <span className="font-extrabold">{dates}</span>
                <span className="text-sm font-bold text-muted-foreground">
                  {reason}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </ShellFrame>
  );
}
