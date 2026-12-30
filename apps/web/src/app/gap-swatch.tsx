import { cn } from "cn";

export const gapOutline = "border-2 border-dotted border-muted-foreground";

export function GapSwatch() {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-5 w-7.5 shrink-0 items-center justify-center rounded-full text-2xs leading-none font-black text-muted-foreground",
        gapOutline,
      )}
    >
      ?
    </span>
  );
}
