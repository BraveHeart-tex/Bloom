import { cn } from "cn";
import type { ReactNode } from "react";
import { IntimacyIcon, SpottingIcon } from "#ui/icons";
import { gapOutline } from "../../src/app/gap-swatch.tsx";
import {
  calendarMarks,
  daysAhead,
  type NamedMark,
} from "../../src/app/marks-link.tsx";
import type { MonthMarks } from "./scenes.ts";

export type Look = "circles" | "strip" | "soft";

export const periodLooks = {
  circles: {
    recorded: "bg-primary",
    ahead: daysAhead,
    expected: "border-2 border-dashed border-primary",
  },
  strip: {
    recorded: "bg-primary",
    ahead: daysAhead,
    expected: "border border-dashed border-primary bg-accent/50",
  },
  soft: {
    recorded: "border border-primary bg-accent-pressed",
    ahead: "border border-primary bg-card",
    expected: "border border-dashed border-primary",
  },
} satisfies Record<Look, Record<"recorded" | "ahead" | "expected", string>>;

export const fertileBand =
  "border border-dashed border-lilac-foreground bg-lilac/50";
export const lateOutline = "border-2 border-dashed border-past-estimate";

export const EggOutline = ({ className }: { readonly className: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      "-rotate-35 rounded-[50%] border-2 border-lilac-foreground bg-lilac",
      className,
    )}
  />
);

export function EggMark() {
  return (
    <svg
      aria-hidden="true"
      className="h-3.5 w-4 shrink-0 fill-lilac stroke-lilac-foreground"
      viewBox="0 0 14 12"
      strokeWidth="1.5"
    >
      <ellipse cx="7" cy="6" rx="5.6" ry="4" transform="rotate(-35 7 6)" />
    </svg>
  );
}

export const LogDot = () => (
  <span className="size-1.5 shrink-0 rounded-full bg-muted-foreground" />
);

const IntimacyMark = () => (
  <span className="[&>svg]:fill-muted-foreground">
    <IntimacyIcon />
  </span>
);

export function DayMarks({
  marks,
  index,
}: {
  readonly marks: MonthMarks;
  readonly index: number;
}) {
  const isOnPeriod =
    marks.passed[index] === true || marks.ahead[index] === true;
  return (
    <>
      {marks.ovulation[index] && isOnPeriod && <EggMark />}
      {marks.spotting[index] ? (
        <SpottingIcon />
      ) : (
        marks.logs[index] && <LogDot />
      )}
      {marks.intimacy[index] && <IntimacyMark />}
    </>
  );
}

export interface MarkGroup {
  readonly title: string;
  readonly marks: readonly NamedMark[];
}

const circle = (className: string) => (
  <span className={cn("size-5.5 rounded-full", className)} />
);

export function groupsOf(marks: MonthMarks, look: Look): readonly MarkGroup[] {
  const { recorded, ahead, expected } = periodLooks[look];
  const period = (className: string) => (
    <span
      className={cn(
        "rounded-full",
        look === "circles" ? "size-5.5" : "h-4 w-6",
        className,
      )}
    />
  );
  const shown = (days: readonly boolean[], name: string, drawing: ReactNode) =>
    days.includes(true) && { name, drawing };
  return [
    {
      title: "Recorded",
      marks: [
        shown(marks.passed, "Period", period(recorded)),
        shown(marks.ahead, "Days ahead", period(ahead)),
        shown(marks.spotting, "Spotting", <SpottingIcon />),
        shown(
          marks.logs.map((isLogged, i) => isLogged && !marks.spotting[i]),
          "Logged",
          <LogDot />,
        ),
        shown(marks.intimacy, "Intimacy", <IntimacyMark />),
        shown(
          marks.incomplete,
          calendarMarks.incomplete.name,
          <span className={cn("h-4 w-6 rounded-full", gapOutline)} />,
        ),
      ].filter((mark) => mark !== false),
    },
    {
      title: "Estimated",
      marks: [
        shown(marks.expected, "Expected period", period(expected)),
        shown(marks.late, "Late period", circle(lateOutline)),
        shown(
          marks.ovulation,
          "Ovulation",
          <EggOutline className="h-4.5 w-6" />,
        ),
        shown(
          marks.fertile,
          "Fertile window",
          <span className={cn("h-4 w-6 rounded-full", fertileBand)} />,
        ),
      ].filter((mark) => mark !== false),
    },
  ].filter(({ marks }) => marks.length > 0);
}
