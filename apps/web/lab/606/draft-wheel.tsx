import { cn } from "cn";
import { useLayoutEffect, useRef, useState } from "react";
import { RefusedBadge } from "../../src/app/period-saving.tsx";

const shortest = 15;
const longest = 90;
const lengths = Array.from(
  { length: longest - shortest + 1 },
  (_, index) => index + shortest,
);
const rowHeight = 44;
const turnPerRow = 21;
const radius = rowHeight / 2 / Math.tan((turnPerRow / 2) * (Math.PI / 180));
const steps: Record<string, number> = {
  ArrowUp: -1,
  ArrowDown: 1,
  PageUp: -7,
  PageDown: 7,
};

function curve(wheel: HTMLElement) {
  const isFlat = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const position = wheel.scrollTop / rowHeight;
  wheel.querySelectorAll<HTMLElement>("[data-number]").forEach((row, index) => {
    const away = index - position;
    const turn = away * turnPerRow;
    row.style.visibility = Math.abs(turn) < 80 ? "visible" : "hidden";
    if (isFlat) return;
    const angle = turn * (Math.PI / 180);
    const shift = radius * Math.sin(angle) - away * rowHeight;
    const depth = radius * (Math.cos(angle) - 1);
    row.style.transform = `perspective(40rem) translate3d(0, ${String(shift)}px, ${String(depth)}px) rotateX(${String(-turn)}deg)`;
  });
}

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
    if (!wheel.current) return;
    wheel.current.scrollTop = (start - shortest) * rowHeight;
    curve(wheel.current);
  }, [start]);
  return (
    <div
      data-base-ui-swipe-ignore=""
      className="relative h-60 overflow-hidden rounded-2xl"
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 top-24.5 h-11 rounded-full border-2 bg-secondary",
          isRefused ? "border-destructive" : "border-transparent",
        )}
      />
      <div
        ref={wheel}
        role="slider"
        aria-label="Cycle length"
        aria-orientation="vertical"
        aria-valuemin={shortest}
        aria-valuemax={longest}
        aria-valuenow={chosen}
        aria-valuetext={`${String(chosen)} days`}
        tabIndex={0}
        className="relative h-full snap-y snap-mandatory [mask-image:linear-gradient(transparent,black_16%,black_84%,transparent)] [scrollbar-width:none] overflow-y-auto overscroll-contain rounded-2xl py-24.5 select-none focus-visible:-outline-offset-2"
        onScroll={({ currentTarget }) => {
          curve(currentTarget);
          const row = Math.round(currentTarget.scrollTop / rowHeight);
          setChosen(Math.min(longest, Math.max(shortest, row + shortest)));
        }}
        onKeyDown={(event) => {
          const step = steps[event.key];
          if (step === undefined) return;
          event.preventDefault();
          event.currentTarget.scrollBy({ top: step * rowHeight });
        }}
      >
        {lengths.map((days) => (
          <div key={days} aria-hidden="true" className="h-11 snap-center">
            <span
              data-number=""
              className={cn(
                "flex h-full items-center justify-center text-3xl tabular-nums",
                days === chosen
                  ? "font-black"
                  : "font-semibold text-muted-foreground",
              )}
            >
              {days}
            </span>
          </div>
        ))}
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-24.5 left-1/2 ml-7 flex h-11 items-center text-lg font-extrabold"
      >
        days
      </span>
      {isRefused && (
        <RefusedBadge className="pointer-events-none absolute top-27 right-3 size-6 text-base" />
      )}
    </div>
  );
}
