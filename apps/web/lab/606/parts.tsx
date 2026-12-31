import { calendarMonth, formatCalendarDate } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { dayText } from "../../src/app/month.tsx";
import { date } from "../fixtures.ts";

export const period = { start: date("2026-06-24"), end: date("2026-06-28") };
export const expectedDay = date("2026-07-22");
export const beforeDay = date("2026-07-18");
export const afterDay = date("2026-07-24");
export const duringPeriod = date("2026-06-26");

const hatching = (color: string, strength: string) =>
  `repeating-linear-gradient(135deg, color-mix(in srgb, var(${color}) ${strength}, transparent) 0 2px, transparent 2px 6px)`;

export function EstimateMark({
  isPast = false,
  className,
}: {
  readonly isPast?: boolean;
  readonly className: string;
}) {
  return (
    <span
      aria-hidden="true"
      style={{
        backgroundImage: isPast
          ? hatching("--past-estimate", "25%")
          : hatching("--primary", "34%"),
      }}
      className={cn(
        "rounded-full border-2 border-dashed",
        isPast ? "border-past-estimate" : "border-primary bg-accent",
        className,
      )}
    />
  );
}

export function InfoButton({ className }: { readonly className?: string }) {
  return (
    <button
      type="button"
      aria-label="How this is estimated"
      className={cn(
        "flex size-11 shrink-0 items-center justify-center text-accent-foreground",
        className,
      )}
    >
      <span className="flex size-6 items-center justify-center rounded-full bg-card">
        <svg
          aria-hidden="true"
          className="size-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 7.5h.01" />
        </svg>
      </span>
    </button>
  );
}

export function DayStrip({
  today,
  length,
}: {
  readonly today: CalendarDate;
  readonly length: 7 | 14;
}) {
  const { days } = calendarMonth(today);
  const from = days.indexOf(today);
  return (
    <ol
      aria-label={length === 7 ? "This week" : "The next two weeks"}
      className="relative mt-4 grid grid-cols-7 gap-y-2.5 self-stretch rounded-2xl bg-card/70 px-2 py-2.5"
    >
      {days.slice(from, from + length).map((day, index) => {
        const isToday = day === today;
        const isExpected = day === expectedDay;
        return (
          <li key={day} className="flex flex-col gap-1.5">
            {index < 7 && (
              <span
                aria-hidden="true"
                className="text-center text-3xs font-extrabold text-muted-foreground"
              >
                {formatCalendarDate(day, { weekday: "narrow" })}
              </span>
            )}
            <span className="relative flex h-10 items-center justify-center font-black">
              {isExpected && <EstimateMark className="absolute inset-0" />}
              <span
                aria-hidden="true"
                className={cn(
                  "relative",
                  isToday &&
                    "flex size-10 items-center justify-center rounded-full bg-foreground text-card",
                )}
              >
                {formatCalendarDate(day, { day: "numeric" })}
              </span>
              <span className="sr-only">
                {dayText(day, isToday, false)}
                {isExpected && ", period may start"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
