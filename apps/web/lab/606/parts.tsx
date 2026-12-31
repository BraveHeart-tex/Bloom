import { cn } from "cn";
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
