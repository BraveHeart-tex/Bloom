import { cn } from "cn";
import { calendarMarks, type NamedMark } from "../../src/app/marks-link.tsx";
import type { Mark } from "./scenes.ts";

export function PossibleSpottingIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-3.25 w-2.75 fill-card stroke-primary"
      viewBox="0 0 10 12"
      strokeWidth="1.4"
      strokeLinejoin="round"
    >
      <path d="M5 1.4C3.7 3.7 2 5.2 2 7.2a3 3 0 0 0 6 0c0-2-1.7-3.5-3-5.8Z" />
    </svg>
  );
}

export function LogMark() {
  return <span className="size-2 rounded-full bg-sky-foreground" />;
}

export function SelectedMark({
  isOnPeriod,
  isOnBand,
}: {
  readonly isOnPeriod: boolean;
  readonly isOnBand: boolean;
}) {
  return (
    <span
      className={cn(
        "absolute left-1/2 -translate-x-1/2 rounded-full",
        isOnBand ? "top-0.5 size-7" : "top-0 size-8",
        isOnPeriod ? "bg-card" : "bg-foreground",
      )}
    />
  );
}

export function TodayLine({ isOnPeriod }: { readonly isOnPeriod: boolean }) {
  return (
    <span
      className={cn(
        "absolute top-6.25 left-1/2 h-0.75 w-4 -translate-x-1/2 rounded-full",
        isOnPeriod ? "bg-card" : "bg-foreground",
      )}
    />
  );
}

const hatching =
  "repeating-linear-gradient(135deg, color-mix(in srgb, var(--primary) 34%, transparent) 0 2px, transparent 2px 6px)";

export function EstimateMark({ className }: { readonly className: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ backgroundImage: hatching }}
      className={cn(
        "rounded-full border-2 border-dashed border-primary bg-accent",
        className,
      )}
    />
  );
}

export const keyOf = (marks: Mark): readonly NamedMark[] =>
  [
    { ...calendarMarks.period, days: marks.passed },
    { ...calendarMarks.ahead, days: marks.ahead },
    {
      name: "Period may start",
      days: marks.estimate,
      drawing: <EstimateMark className="h-4 w-6" />,
    },
    { ...calendarMarks.incomplete, days: marks.incomplete },
    { ...calendarMarks.spotting, days: marks.spotting },
    {
      name: "Spotting possible",
      days: marks.headsUp,
      drawing: <PossibleSpottingIcon />,
    },
    { ...calendarMarks.logged, days: marks.logs },
    { ...calendarMarks.intimacy, days: marks.intimacy },
  ].filter(({ days }) => days.includes(true));
