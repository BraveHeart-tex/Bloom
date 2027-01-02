import { cn } from "cn";

export const recordedStrip = "border border-primary bg-accent-pressed";
export const aheadStrip = "border border-primary bg-card";
export const expectedStrip = "border border-dashed border-primary";
export const fertileBand =
  "border border-dashed border-lilac-foreground bg-lilac/50";
export const lateStrip = "border border-dashed border-past-estimate";

export const OvulationEgg = ({ className }: { readonly className: string }) => (
  <span
    aria-hidden="true"
    data-egg="behind"
    className={cn(
      "-rotate-35 rounded-egg border-2 border-lilac-foreground bg-lilac",
      className,
    )}
  />
);
