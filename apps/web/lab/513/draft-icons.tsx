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
}: {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}) {
  const left = x - dropCenter.x * scale;
  const top = y - dropCenter.y * scale;
  return (
    <path
      d={drop}
      transform={`translate(${String(left)} ${String(top)}) scale(${String(scale)})`}
      strokeWidth={stroke / scale}
      fill="currentColor"
      fillOpacity=".22"
    />
  );
}

export function OneDropIcon() {
  return (
    <DraftIcon>
      <Drop x={12} y={12} scale={0.8} />
    </DraftIcon>
  );
}

export function TwoDropsIcon() {
  return (
    <DraftIcon>
      <Drop x={6.9} y={12} scale={0.68} />
      <Drop x={17.1} y={12} scale={0.68} />
    </DraftIcon>
  );
}

export function ThreeDropsIcon() {
  return (
    <DraftIcon>
      <Drop x={12} y={6.6} scale={0.58} />
      <Drop x={6.4} y={16.4} scale={0.58} />
      <Drop x={17.6} y={16.4} scale={0.58} />
    </DraftIcon>
  );
}

export function BatteryIcon({ bars }: { readonly bars: 1 | 2 | 3 }) {
  return (
    <DraftIcon>
      <rect
        x="2"
        y="6.8"
        width="17.6"
        height="10.4"
        rx="3"
        fill="currentColor"
        fillOpacity=".22"
      />
      <path d="M22.2 10.8v2.4" />
      {[5.2, 9.4, 13.6].slice(0, bars).map((x) => (
        <rect
          key={x}
          x={x}
          y="9.7"
          width="2.8"
          height="4.6"
          rx="1"
          fill="currentColor"
          stroke="none"
        />
      ))}
    </DraftIcon>
  );
}
