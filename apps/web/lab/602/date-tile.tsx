import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import { monthDay } from "../../src/app/dates.ts";
import { RefusedBadge } from "../../src/app/period-saving.tsx";

export function DateTile({
  name,
  date,
  isChosen,
  isRefused = false,
  onChoose,
}: {
  readonly name: string;
  readonly date: CalendarDate | undefined;
  readonly isChosen: boolean;
  readonly isRefused?: boolean;
  readonly onChoose?: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      onClick={onChoose}
      className={cn(
        "flex h-15.5 min-w-0 flex-1 items-center gap-2 rounded-xl border-3 px-3.25 text-left",
        isChosen
          ? isRefused
            ? "border-destructive bg-card"
            : "border-ring bg-card"
          : "border-card-muted bg-card-muted",
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-xs font-extrabold text-muted-foreground">
          {name}
        </span>
        <span className="font-black whitespace-nowrap">
          {date ? monthDay(date) : "Not recorded"}
        </span>
      </span>
      {isChosen && isRefused && <RefusedBadge className="size-4.5 text-xs" />}
    </button>
  );
}
