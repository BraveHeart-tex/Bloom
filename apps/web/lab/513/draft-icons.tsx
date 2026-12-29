import type { ReactNode } from "react";

const drop =
  "M12 3.5C9.5 7.6 6.5 10.6 6.5 14a5.5 5.5 0 0 0 11 0c0-3.4-3-6.4-5.5-10.5Z";
const dropCenter = { x: 12, y: 11.5 };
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

function Drop({
  x,
  y,
  scale,
  tilt = 0,
  hasShine = false,
}: {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly tilt?: number;
  readonly hasShine?: boolean;
}) {
  const place = [
    `translate(${String(x)} ${String(y)})`,
    `rotate(${String(tilt)})`,
    `scale(${String(scale)})`,
    `translate(${String(-dropCenter.x)} ${String(-dropCenter.y)})`,
  ].join(" ");
  return (
    <g transform={place} strokeWidth={stroke / scale}>
      <path d={drop} fill="currentColor" fillOpacity=".22" />
      {hasShine && <path d="M9.7 14.1c.1 1.3.8 2.1 1.9 2.4" />}
    </g>
  );
}

export function OneDropIcon() {
  return (
    <DraftIcon>
      <Drop x={12} y={12} scale={0.9} hasShine />
    </DraftIcon>
  );
}

export function TwoDropsIcon() {
  return (
    <DraftIcon>
      <Drop x={8.8} y={13} scale={0.9} hasShine />
      <Drop x={18.4} y={8.4} scale={0.5} tilt={10} />
    </DraftIcon>
  );
}

export function ThreeDropsIcon() {
  return (
    <DraftIcon>
      <Drop x={8} y={12.6} scale={0.9} hasShine />
      <Drop x={17} y={5.8} scale={0.42} tilt={12} />
      <Drop x={18.6} y={16.6} scale={0.58} tilt={-6} />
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
