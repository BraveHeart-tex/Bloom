import { cn } from "cn";
import type { ReactNode } from "react";
import { IntimacyIcon, SpottingIcon } from "#ui/icons";
import { gapOutline } from "../../src/app/gap-swatch.tsx";
import type { Mark } from "./scenes.ts";

export type Look = "ring" | "cutout" | "underline";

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

export function LogMark({ look }: { readonly look: Look }) {
  if (look === "ring")
    return <span className="size-2 rounded-full bg-sky-foreground" />;
  if (look === "cutout")
    return <span className="h-0.75 w-3 rounded-full bg-muted-foreground" />;
  return (
    <svg
      aria-hidden="true"
      className="size-3 fill-none stroke-mint-foreground"
      viewBox="0 0 12 12"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m2 6.5 2.7 2.7L10 3.4" />
    </svg>
  );
}

export function TodayMark({
  look,
  isOnBand,
}: {
  readonly look: Look;
  readonly isOnBand: boolean;
}) {
  if (look === "underline")
    return (
      <span
        className={cn(
          "absolute top-6.25 left-1/2 h-0.75 w-4 -translate-x-1/2 rounded-full",
          isOnBand ? "bg-card" : "bg-foreground",
        )}
      />
    );
  return (
    <span
      className={cn(
        "absolute left-1/2 -translate-x-1/2 rounded-full",
        look === "ring" && "top-0.5 size-7 border-2",
        look === "ring" && (isOnBand ? "border-card" : "border-foreground"),
        look === "cutout" && isOnBand && "top-0.5 size-7 bg-card",
        look === "cutout" && !isOnBand && "top-0 size-8 bg-foreground",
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

function TodaySwatch({ look }: { readonly look: Look }) {
  if (look === "ring")
    return <span className="size-4 rounded-full border-2 border-foreground" />;
  if (look === "cutout")
    return <span className="size-4 rounded-full bg-foreground" />;
  return <span className="h-0.75 w-4 rounded-full bg-foreground" />;
}

const swatch = "h-4 w-6 rounded-full";

export interface KeyEntry {
  readonly name: string;
  readonly drawing: ReactNode;
  readonly days: readonly boolean[];
}

export const keyOf = (marks: Mark, look: Look): readonly KeyEntry[] =>
  [
    {
      name: "Period",
      days: marks.passed,
      drawing: <span className={cn(swatch, "bg-primary")} />,
    },
    {
      name: "Days ahead",
      days: marks.ahead,
      drawing: (
        <span className={cn(swatch, "border-2 border-primary bg-accent")} />
      ),
    },
    {
      name: "Period may start",
      days: marks.estimate,
      drawing: <EstimateMark className="h-4 w-6" />,
    },
    {
      name: "Incomplete",
      days: marks.incomplete,
      drawing: (
        <span
          className={cn(
            swatch,
            gapOutline,
            "flex items-center justify-center text-3xs leading-none font-black text-muted-foreground",
          )}
        >
          ?
        </span>
      ),
    },
    { name: "Spotting", days: marks.spotting, drawing: <SpottingIcon /> },
    {
      name: "Spotting possible",
      days: marks.headsUp,
      drawing: <PossibleSpottingIcon />,
    },
    { name: "Logged", days: marks.logs, drawing: <LogMark look={look} /> },
    { name: "Intimacy", days: marks.intimacy, drawing: <IntimacyIcon /> },
    {
      name: "Today",
      days: marks.today,
      drawing: <TodaySwatch look={look} />,
    },
  ].filter(({ days }) => days.includes(true));
