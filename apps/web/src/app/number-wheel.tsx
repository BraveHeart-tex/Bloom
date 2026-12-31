import { cn } from "cn";
import { useLayoutEffect, useRef, useState } from "react";
import { RefusedBadge } from "./period-saving.tsx";

const rowHeight = 44;
const turnPerRow = 21;
const radius = rowHeight / 2 / Math.tan((turnPerRow / 2) * (Math.PI / 180));
// CONSTRAINT: VoiceOver on iOS sends ArrowUp to raise a vertical slider, so up is the larger number although the wheel shows it below.
const steps: Record<string, number> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
  PageUp: 7,
  PageDown: -7,
  Home: -Infinity,
  End: Infinity,
};

function curve(wheel: HTMLElement) {
  const position = wheel.scrollTop / rowHeight;
  wheel.querySelectorAll<HTMLElement>("[data-row]").forEach((row, index) => {
    const away = index - position;
    const turn = away * turnPerRow;
    const angle = turn * (Math.PI / 180);
    const shift = radius * Math.sin(angle) - away * rowHeight;
    const depth = radius * (Math.cos(angle) - 1);
    row.style.visibility = Math.abs(turn) < 80 ? "visible" : "hidden";
    row.style.transform = `perspective(40rem) translate3d(0, ${String(shift)}px, ${String(depth)}px) rotateX(${String(-turn)}deg)`;
  });
}

export function NumberWheel({
  name,
  min,
  max,
  unit,
  value,
  onChange,
  isRefused,
}: {
  readonly name: string;
  readonly min: number;
  readonly max: number;
  readonly unit: (value: number) => string;
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly isRefused: boolean;
}) {
  const wheel = useRef<HTMLDivElement>(null);
  const [start] = useState(value - min);
  useLayoutEffect(() => {
    if (!wheel.current) return;
    wheel.current.scrollTop = start * rowHeight;
    curve(wheel.current);
  }, [start]);
  const choose = (next: number) => {
    const chosen = Math.min(max, Math.max(min, next));
    if (chosen !== value) onChange(chosen);
    return chosen;
  };
  return (
    <div
      data-base-ui-swipe-ignore=""
      className="relative h-60 shrink-0 overflow-hidden rounded-2xl"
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
        aria-label={name}
        aria-orientation="vertical"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${String(value)} ${unit(value)}`}
        tabIndex={0}
        className="relative h-full snap-y snap-mandatory [mask-image:linear-gradient(transparent,black_16%,black_84%,transparent)] [scrollbar-width:none] overflow-y-auto overscroll-contain rounded-2xl py-24.5 select-none focus-visible:-outline-offset-2"
        onScroll={({ currentTarget }) => {
          curve(currentTarget);
          choose(min + Math.round(currentTarget.scrollTop / rowHeight));
        }}
        onKeyDown={(event) => {
          const step = steps[event.key];
          if (step === undefined) return;
          event.preventDefault();
          event.currentTarget.scrollTop =
            (choose(value + step) - min) * rowHeight;
        }}
      >
        {Array.from({ length: max - min + 1 }, (_, index) => index + min).map(
          (number) => (
            <div key={number} aria-hidden="true" className="h-11 snap-center">
              <span
                data-row=""
                className={cn(
                  "flex h-full items-center justify-center text-3xl tabular-nums motion-reduce:transform-none!",
                  number === value
                    ? "font-black"
                    : "font-semibold text-muted-foreground",
                )}
              >
                {number}
              </span>
            </div>
          ),
        )}
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-24.5 left-1/2 ml-7 flex h-11 items-center text-lg font-extrabold"
      >
        {unit(value)}
      </span>
      {isRefused && (
        <RefusedBadge className="pointer-events-none absolute top-27 right-3 size-6 text-base" />
      )}
    </div>
  );
}
