import type { ReactNode } from "react";

const drop =
  "M12 3.5C9.5 7.6 6.5 10.6 6.5 14a5.5 5.5 0 0 0 11 0c0-3.4-3-6.4-5.5-10.5Z";
const dropCenter = 12;
const dropBottom = 19.5;
const stroke = 1.8;

function DraftIcon({ children }: { readonly children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      className="size-7"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

const baseline = 19;

function Drop({
  x,
  scale,
  bottom = baseline,
}: {
  readonly x: number;
  readonly scale: number;
  readonly bottom?: number;
}) {
  const left = x - dropCenter * scale;
  const top = bottom - dropBottom * scale;
  return (
    <path
      d={drop}
      transform={`translate(${String(left)} ${String(top)}) scale(${String(scale)})`}
      fill="currentColor"
      strokeWidth={1 / scale}
    />
  );
}

export function OneDropIcon() {
  return (
    <DraftIcon>
      <Drop x={12} scale={0.9} />
    </DraftIcon>
  );
}

export function TwoDropsIcon() {
  return (
    <DraftIcon>
      <Drop x={8.2} scale={0.9} />
      <Drop x={17.9} scale={0.52} />
    </DraftIcon>
  );
}

export function ThreeDropsIcon() {
  return (
    <DraftIcon>
      <Drop x={8.4} scale={0.9} />
      <Drop x={17.6} scale={0.4} bottom={11} />
      <Drop x={17.6} scale={0.4} />
    </DraftIcon>
  );
}

const levels = {
  low: { width: 4, className: "fill-(--draft-energy-low)" },
  usual: { width: 7.8, className: "fill-(--draft-energy-usual)" },
  high: { width: 11.6, className: "fill-(--draft-energy-high)" },
} as const;

export function BatteryIcon({
  level,
}: {
  readonly level: keyof typeof levels;
}) {
  const { width, className } = levels[level];
  return (
    <DraftIcon>
      <rect x="2" y="6.2" width="17.6" height="11.6" rx="3.2" />
      <path d="M22.2 10.6v2.8" />
      <rect
        x="5"
        y="9.2"
        width={width}
        height="5.6"
        rx="1.4"
        className={className}
        stroke="none"
      />
    </DraftIcon>
  );
}
