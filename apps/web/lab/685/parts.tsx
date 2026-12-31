import { calendarMonth, formatCalendarDate } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { HappyIcon, MediumFlowIcon, SymptomsIcon } from "#ui/icons";
import { dayText } from "../../src/app/month.tsx";
import type { Row, Span } from "./story.ts";

const hatching = (color: string, strength: string) =>
  `repeating-linear-gradient(135deg, color-mix(in srgb, var(${color}) ${strength}, transparent) 0 2px, transparent 2px 6px)`;

export const estimated = {
  style: { backgroundImage: hatching("--primary", "34%") },
  className: "border-dashed border-primary bg-accent",
};
export const pastEstimated = {
  style: { backgroundImage: hatching("--past-estimate", "25%") },
  className: "border-dashed border-past-estimate",
};

function Drawn({
  children,
  ...props
}: {
  children: ReactNode;
  width?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className="size-5.5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={props.width ?? "1.9"}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function InfoButton({
  isOpen,
  onPress,
}: {
  readonly isOpen?: boolean;
  readonly onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-label="How this is estimated"
      aria-expanded={isOpen}
      onClick={onPress}
      className="-my-2.5 -mr-3 flex size-11 shrink-0 items-center justify-center text-accent-foreground"
    >
      <span
        className={cn(
          "flex size-6 items-center justify-center rounded-full bg-card [&_svg]:size-4",
          isOpen && "bg-accent-foreground text-card",
        )}
      >
        <Drawn width="2.6">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 7.5h.01" />
        </Drawn>
      </span>
    </button>
  );
}

const rowIcons: Record<Row["name"], { color: string; drawing: ReactNode }> = {
  "Cycle phase": {
    color: "bg-lilac text-lilac-foreground",
    drawing: (
      <Drawn>
        <circle cx="12" cy="12" r="8.5" />
        <path
          d="M12 3.5a8.5 8.5 0 0 1 0 17Z"
          fill="currentColor"
          stroke="none"
        />
      </Drawn>
    ),
  },
  Ovulation: {
    color: "bg-butter text-butter-foreground",
    drawing: (
      <Drawn>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
      </Drawn>
    ),
  },
  "Fertile window": {
    color: "bg-mint text-mint-foreground",
    drawing: (
      <Drawn>
        <path d="M12 20.5v-9M12 14c-4.5 0-7-2.5-7-7 4.5 0 7 2.5 7 7ZM12 11.5c0-4 2.5-6.5 7-6.5 0 4.5-2.5 6.5-7 6.5Z" />
      </Drawn>
    ),
  },
};

export function RowIcon({ name }: { readonly name: Row["name"] }) {
  const { color, drawing } = rowIcons[name];
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-sm",
        color,
      )}
    >
      {drawing}
    </span>
  );
}

export function weekFrom(today: CalendarDate) {
  const { days } = calendarMonth(today);
  const from = days.indexOf(today);
  return days.slice(from, from + 7);
}

export function WeekStrip({
  today,
  may,
}: {
  readonly today: CalendarDate;
  readonly may: Span;
}) {
  return (
    <ol
      aria-label="This week"
      className="relative mt-4 grid grid-cols-7 self-stretch rounded-2xl bg-card/70 px-2 py-2.5"
    >
      {weekFrom(today).map((day) => {
        const isToday = day === today;
        const isPossible = day >= may.from && day <= may.to;
        return (
          <li key={day} className="flex flex-col gap-1.5">
            <span
              aria-hidden="true"
              className="text-center text-3xs font-extrabold text-muted-foreground"
            >
              {formatCalendarDate(day, { weekday: "narrow" })}
            </span>
            <span
              style={isPossible ? estimated.style : undefined}
              className={cn(
                "flex h-10 items-center justify-center font-black",
                isToday && "mx-auto w-10 rounded-full bg-foreground text-card",
                isPossible && `border-y-2 ${estimated.className}`,
                day === may.from && "rounded-l-full border-l-2",
                day === may.to && "rounded-r-full border-r-2",
              )}
            >
              <span aria-hidden="true">
                {formatCalendarDate(day, { day: "numeric" })}
              </span>
              <span className="sr-only">
                {dayText(day, isToday, false)}
                {isPossible && ", period may start"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const tiles = [
  {
    label: "Flow",
    icon: <MediumFlowIcon />,
    color: "bg-secondary text-secondary-foreground",
  },
  {
    label: "Symptoms",
    icon: <SymptomsIcon />,
    color: "bg-butter text-butter-foreground",
  },
  { label: "Mood", icon: <HappyIcon />, color: "bg-mint text-mint-foreground" },
];

export function LogToday() {
  return (
    <section
      aria-labelledby="today-logging"
      className="flex flex-col gap-3 self-stretch"
    >
      <h2 id="today-logging" className="text-2xl font-black">
        Log today
      </h2>
      <div className="grid grid-cols-3 gap-2.5">
        {tiles.map(({ label, icon, color }) => (
          <Button
            key={label}
            variant="ghost"
            className="h-24 min-w-0 flex-col gap-2 rounded-xl bg-card p-0 text-xs leading-[1.15] font-bold text-card-foreground shadow-card"
          >
            <span
              className={cn(
                "flex size-12 items-center justify-center rounded-md",
                color,
              )}
            >
              {icon}
            </span>
            <span>{label}</span>
          </Button>
        ))}
      </div>
    </section>
  );
}
