import { cn } from "cn";
import type { ReactNode } from "react";
import { IntimacyIcon, PossibleSpottingIcon, SpottingIcon } from "#ui/icons";
import {
  calendarMarks,
  daysAhead,
  type NamedMark,
} from "../../src/app/marks-link.tsx";
import type { MonthMarks } from "./scenes.ts";

export type Look = "circles" | "bands" | "window";

export const expectedOutline = "border-2 border-dashed border-primary";
export const fertileFill =
  "border-2 border-dashed border-lilac-foreground bg-lilac";

export const EggOutline = ({ className }: { readonly className: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      "-rotate-35 rounded-[50%] border-2 border-dashed border-lilac-foreground",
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

export function DayMarks({
  marks,
  index,
  look,
}: {
  readonly marks: MonthMarks;
  readonly index: number;
  readonly look: Look;
}) {
  const hasSpotting = marks.spotting[index] === true;
  const hasLog = marks.logs[index] === true;
  const hasIntimacy = marks.intimacy[index] === true;
  const egg = look !== "circles" && marks.ovulation[index] && <EggMark />;
  if (look !== "bands")
    return (
      <>
        {egg}
        {hasSpotting ? <SpottingIcon /> : (hasLog || hasIntimacy) && <LogDot />}
      </>
    );
  return (
    <>
      {marks.incomplete[index] && !marks.incomplete[index - 1] && (
        <span className="text-xs leading-none font-black text-muted-foreground">
          ?
        </span>
      )}
      {egg}
      {hasSpotting && <SpottingIcon />}
      {marks.headsUp[index] && <PossibleSpottingIcon />}
      {hasLog && <LogDot />}
      {hasIntimacy && <IntimacyIcon />}
    </>
  );
}

export interface MarkGroup {
  readonly title: string;
  readonly marks: readonly NamedMark[];
}

export function groupsOf(marks: MonthMarks, look: Look): readonly MarkGroup[] {
  const swatch = look === "circles" ? "size-5.5" : "h-4 w-6";
  const pill = (className: string): ReactNode => (
    <span className={cn("rounded-full", swatch, className)} />
  );
  const isMerged = look !== "bands";
  const shown = (days: readonly boolean[], name: string, drawing: ReactNode) =>
    days.includes(true) && { name, drawing };
  const groups = [
    {
      title: "Recorded",
      marks: [
        shown(marks.passed, "Period", pill("bg-primary")),
        shown(marks.ahead, "Days ahead", pill(daysAhead)),
        shown(marks.spotting, "Spotting", <SpottingIcon />),
        shown(
          isMerged
            ? marks.logs.map((isLogged, i) => isLogged || !!marks.intimacy[i])
            : marks.logs,
          "Logged",
          <LogDot />,
        ),
        !isMerged && shown(marks.intimacy, "Intimacy", <IntimacyIcon />),
        marks.incomplete.includes(true) && calendarMarks.incomplete,
      ],
    },
    {
      title: "Estimated",
      marks: [
        shown(marks.expected, "Expected period", pill(expectedOutline)),
        shown(
          marks.ovulation,
          "Ovulation",
          look === "circles" ? (
            <EggOutline className="h-4.5 w-6" />
          ) : (
            <EggMark />
          ),
        ),
        look === "window" &&
          shown(marks.fertile, "Fertile window", pill(fertileFill)),
        !isMerged &&
          shown(marks.headsUp, "Spotting possible", <PossibleSpottingIcon />),
      ],
    },
  ];
  return groups
    .map(({ title, marks }) => ({
      title,
      marks: marks.filter((mark) => mark !== false),
    }))
    .filter(({ marks }) => marks.length > 0);
}
