import { cn } from "cn";
import { useLayoutEffect, useRef, useState } from "react";
import { RefusedBadge } from "../../src/app/period-saving.tsx";

const lengths = Array.from({ length: 76 }, (_, index) => index + 15);
const rowHeight = 44;

export function LengthWheel({
  start,
  isRefused = false,
}: {
  readonly start: number;
  readonly isRefused?: boolean;
}) {
  const wheel = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState(start);
  useLayoutEffect(() => {
    if (wheel.current) wheel.current.scrollTop = (start - 15) * rowHeight;
  }, [start]);
  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 top-22 h-11 rounded-full border-2 bg-secondary",
          isRefused ? "border-destructive" : "border-ring",
        )}
      />
      <div
        ref={wheel}
        role="listbox"
        aria-label="Cycle length in days"
        tabIndex={0}
        className="relative h-55 snap-y snap-mandatory [scrollbar-width:none] overflow-y-auto overscroll-contain py-22"
        onScroll={({ currentTarget }) => {
          setChosen(Math.round(currentTarget.scrollTop / rowHeight) + 15);
        }}
      >
        {lengths.map((days) => (
          <button
            key={days}
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={days === chosen}
            className={cn(
              "flex h-11 w-full snap-center items-center justify-center text-xl",
              days === chosen
                ? "text-3xl font-black"
                : "font-semibold text-muted-foreground",
            )}
            onClick={() => {
              wheel.current?.scrollTo({
                top: (days - 15) * rowHeight,
                behavior: "smooth",
              });
            }}
          >
            {days === chosen ? `${String(days)} days` : days}
          </button>
        ))}
      </div>
      {isRefused && (
        <RefusedBadge className="absolute top-20 right-3 size-6 text-base" />
      )}
    </div>
  );
}
