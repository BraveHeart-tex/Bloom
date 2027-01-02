import type { ReactNode, SVGProps } from "react";

function Icon({
  children,
  ...props
}: SVGProps<SVGSVGElement> & { readonly children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      className="size-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {children}
    </svg>
  );
}

export function TodayIcon() {
  return (
    <Icon stroke="none">
      <path
        d="M12 21.5c-4.8-3.2-7.5-6.6-7.5-10.5a7.5 7.5 0 0 1 15 0c0 3.9-2.7 7.3-7.5 10.5Z"
        fill="currentColor"
      />
      <circle className="fill-card" cx="12" cy="11" r="2.6" />
    </Icon>
  );
}

export function CalendarIcon() {
  return (
    <Icon strokeWidth="1.9">
      <rect x="3.5" y="4.5" width="17" height="16" rx="4" />
      <path d="M3.5 9.5h17M8.5 2.8v3.4M15.5 2.8v3.4" />
    </Icon>
  );
}

export function InsightsIcon() {
  return (
    <Icon>
      <rect x="3.5" y="11" width="4.6" height="9.5" rx="2.3" />
      <rect x="9.7" y="4" width="4.6" height="16.5" rx="2.3" />
      <rect x="15.9" y="8" width="4.6" height="12.5" rx="2.3" />
    </Icon>
  );
}

export function SettingsIcon() {
  return (
    <Icon className="size-5.5">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </Icon>
  );
}

export function BackIcon() {
  return (
    <Icon className="size-5.5" strokeWidth="2.4">
      <path d="m15 6-6 6 6 6" />
    </Icon>
  );
}

export function PlusIcon() {
  return (
    <Icon className="size-5" strokeWidth="2.6">
      <path d="M12 5v14M5 12h14" />
    </Icon>
  );
}

export function CheckIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon className="size-2.75" strokeWidth="4" {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Icon>
  );
}

export function CloseIcon() {
  return (
    <Icon className="size-5" strokeWidth="2.6">
      <path d="M7 7l10 10M17 7 7 17" />
    </Icon>
  );
}

export function ChevronIcon() {
  return (
    <Icon className="size-4.5" strokeWidth="2.4">
      <path d="m9 6 6 6-6 6" />
    </Icon>
  );
}

export function InfoIcon() {
  return (
    <Icon className="size-4" strokeWidth="2.6">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.5h.01" />
    </Icon>
  );
}

export function CyclePhaseIcon() {
  return (
    <Icon className="size-5.5" strokeWidth="1.9">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function OvulationIcon() {
  return (
    <Icon className="size-5.5" strokeWidth="1.9">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
    </Icon>
  );
}

export function FertileWindowIcon() {
  return (
    <Icon className="size-5.5" strokeWidth="1.9">
      <path d="M12 20.5v-9M12 14c-4.5 0-7-2.5-7-7 4.5 0 7 2.5 7 7ZM12 11.5c0-4 2.5-6.5 7-6.5 0 4.5-2.5 6.5-7 6.5Z" />
    </Icon>
  );
}

export function ClockIcon() {
  return (
    <Icon className="size-5" strokeWidth="2.2">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Icon>
  );
}

export function DownloadIcon() {
  return (
    <Icon className="size-5" strokeWidth="2.2">
      <path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14" />
    </Icon>
  );
}

export function SignInIcon() {
  return (
    <Icon className="size-4.5" strokeWidth="2">
      <path d="M10 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h4M14 8l4 4-4 4M18 12H9" />
    </Icon>
  );
}

export function SignOutIcon() {
  return (
    <Icon className="size-4.5" strokeWidth="2">
      <path d="M14 4.5h4A1.5 1.5 0 0 1 19.5 6v12a1.5 1.5 0 0 1-1.5 1.5h-4M10 8l-4 4 4 4M6 12h9" />
    </Icon>
  );
}

function StateIcon({ children }: { readonly children: ReactNode }) {
  return (
    <Icon className="size-6.5" strokeWidth="2.2">
      {children}
    </Icon>
  );
}

export function AccountRefusedIcon() {
  return (
    <StateIcon>
      <circle cx="10" cy="8" r="3.8" />
      <path d="M3.5 19.5a6.5 6.5 0 0 1 11-4.7M16.5 16.5l4.5 4.5M21 16.5 16.5 21" />
    </StateIcon>
  );
}

export function RetryIcon() {
  return (
    <StateIcon>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9M19.5 4.5V9H15" />
    </StateIcon>
  );
}

export function OfflineIcon() {
  return (
    <StateIcon>
      <path d="M3 3l18 18M8.5 16.2a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 4.2-2.5M19 12.6a10 10 0 0 0-3-2M12 19.5h.01" />
    </StateIcon>
  );
}

export function LockIcon() {
  return (
    <StateIcon>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2.6" />
      <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" />
    </StateIcon>
  );
}

export function SpottingIcon() {
  return (
    <Icon
      className="h-3.25 w-2.75 fill-primary"
      viewBox="0 0 10 12"
      stroke="none"
    >
      <path d="M5 1C3.6 3.4 2 5 2 7a3 3 0 0 0 6 0c0-2-1.6-3.6-3-6Z" />
    </Icon>
  );
}

export function PossibleSpottingIcon() {
  return (
    <Icon
      className="h-3.25 w-2.75 shrink-0 fill-card stroke-primary"
      viewBox="0 0 10 12"
      strokeWidth="1.4"
    >
      <path d="M5 1.4C3.7 3.7 2 5.2 2 7.2a3 3 0 0 0 6 0c0-2-1.7-3.5-3-5.8Z" />
    </Icon>
  );
}

export function LoggedIcon() {
  return (
    <Icon
      className="size-1.5 fill-muted-foreground"
      viewBox="0 0 8 8"
      stroke="none"
    >
      <circle cx="4" cy="4" r="4" />
    </Icon>
  );
}

export function EggIcon() {
  return (
    <Icon
      className="h-3.5 w-4 shrink-0 fill-lilac stroke-lilac-foreground"
      viewBox="0 0 14 12"
      strokeWidth="1.5"
    >
      <ellipse cx="7" cy="6" rx="5.6" ry="4" transform="rotate(-35 7 6)" />
    </Icon>
  );
}

export function IntimacyIcon() {
  return (
    <Icon
      className="size-3 shrink-0 fill-muted-foreground"
      viewBox="0 0 12 12"
      stroke="none"
    >
      <path d="M6 10.5C2.8 8.4 1.2 6.6 1.2 4.6A2.5 2.5 0 0 1 6 3.4a2.5 2.5 0 0 1 4.8 1.2c0 2-1.6 3.8-4.8 5.9Z" />
    </Icon>
  );
}

export function HeartIcon() {
  return (
    <Icon className="size-5" strokeWidth="2">
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
    </Icon>
  );
}

const drop =
  "M12 3.5C9.5 7.6 6.5 10.6 6.5 14a5.5 5.5 0 0 0 11 0c0-3.4-3-6.4-5.5-10.5Z";

export function NoFlowIcon() {
  return (
    <Icon className="size-7">
      <path d={drop} />
      <path d="M5 19 19 5" />
    </Icon>
  );
}

const dropCenter = 12;
const dropBottom = 19.5;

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

export function LightFlowIcon() {
  return (
    <Icon className="size-7">
      <Drop x={12} scale={0.9} />
    </Icon>
  );
}

export function MediumFlowIcon() {
  return (
    <Icon className="size-7">
      <Drop x={8.2} scale={0.9} />
      <Drop x={17.9} scale={0.52} />
    </Icon>
  );
}

export function HeavyFlowIcon() {
  return (
    <Icon className="size-7">
      <Drop x={8.4} scale={0.9} />
      <Drop x={17.6} scale={0.4} bottom={11} />
      <Drop x={17.6} scale={0.4} />
    </Icon>
  );
}

const levels = {
  low: { width: 4, className: "fill-energy-low" },
  usual: { width: 7.8, className: "fill-energy-usual" },
  high: { width: 11.6, className: "fill-energy-high" },
} as const;

export function BatteryIcon({
  level,
}: {
  readonly level: keyof typeof levels;
}) {
  const { width, className } = levels[level];
  return (
    <Icon className="size-7">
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
    </Icon>
  );
}

export function CrampsIcon() {
  return (
    <Icon className="size-7">
      <path
        d="M8 8.6C8 7.4 9.4 7 12 7s4 .4 4 1.6c0 3.2-1.8 4.4-2.8 5.8V18a1.2 1.2 0 0 1-2.4 0v-3.6C9.8 13 8 11.8 8 8.6Z"
        fill="currentColor"
        fillOpacity=".22"
      />
      <path d="M8.1 8.3C6.4 7.7 5.2 6.7 4.8 5.4M15.9 8.3c1.7-.6 2.9-1.6 3.3-2.9" />
      <circle cx="4.6" cy="8.6" r="1.5" fill="currentColor" fillOpacity=".22" />
      <circle
        cx="19.4"
        cy="8.6"
        r="1.5"
        fill="currentColor"
        fillOpacity=".22"
      />
      <path d="M7.2 15.6 5.4 16.6M16.8 15.6l1.8 1M7.6 18.6l-2 .3M16.4 18.6l2 .3" />
    </Icon>
  );
}

const bolt = "M2.2-5.2 0-1.8h2.6L.8 1.4";

export function LowerBackPainIcon() {
  return (
    <Icon className="size-7">
      <g transform="translate(-2.6 0)">
        <path
          d="M7.2 3.2c-.5 3 .8 5 .8 7.4 0 3-2.8 4.6-2.8 9.9h13.6c0-5.3-2.8-6.9-2.8-9.9 0-2.4 1.3-4.4.8-7.4"
          fill="currentColor"
          fillOpacity=".22"
        />
        <path d="M12 4.2v.1M12 7.6v.1M12 11v.1M12 14.4v.1M12 17.6v.1" />
      </g>
      <path transform="translate(18.6 12.4)" d={bolt} />
    </Icon>
  );
}

export function LegPainIcon() {
  return (
    <Icon className="size-7">
      <path
        transform="translate(-2.8 0)"
        d="M8.2 3h6.6c0 3-.5 5-.8 7.5-.3 2.6-.2 4.6-.4 6.8 1.4.5 3.5.8 4.2 1.8.5.8 0 1.6-.8 1.6H9.2c-.6 0-1-.4-1-1 0-3 .7-5 .4-8.2C8.4 9 7.9 6 8.2 3Z"
        fill="currentColor"
        fillOpacity=".22"
      />
      <path transform="translate(17.4 10.6)" d={bolt} />
    </Icon>
  );
}

export function HeadacheIcon() {
  return (
    <Icon className="size-7">
      <circle cx="11" cy="13.2" r="7" fill="currentColor" fillOpacity=".22" />
      <path d="M7.6 12.3l1.8 1-1.8 1M14.4 12.3l-1.8 1 1.8 1" />
      <path d="M10 16.8h2" />
      <path d="M18.6 2.6 16.4 6h2.6l-1.8 3.2" />
    </Icon>
  );
}

export function BloatingIcon() {
  return (
    <Icon className="size-7">
      <path
        d="M9 3.5v3.8c-2.7 1.3-4.2 3.6-4.2 6.4 0 3.8 3.1 6.8 7.2 6.8s7.2-3 7.2-6.8c0-2.8-1.5-5.1-4.2-6.4V3.5"
        fill="currentColor"
        fillOpacity=".22"
      />
      <path d="M12 13.6v1.6" />
    </Icon>
  );
}

export function BreastTendernessIcon() {
  return (
    <Icon className="size-7">
      <path d="M6.5 4v5.5M17.5 4v5.5" />
      <path
        d="M3.5 11.5c2-.2 3-2 3-2 2 .4 4.3 1.4 5.5 3 1.2-1.6 3.5-2.6 5.5-3 0 0 1 1.8 3 2 0 4-2 6.7-4.6 6.7-2 0-3.2-1-3.9-2.4-.7 1.4-1.9 2.4-3.9 2.4-2.6 0-4.6-2.7-4.6-6.7Z"
        fill="currentColor"
        fillOpacity=".22"
      />
    </Icon>
  );
}

function MoodIcon({ children }: { readonly children: ReactNode }) {
  return (
    <Icon className="size-7 text-butter-foreground">
      <circle cx="12" cy="12" r="8.6" className="fill-mood-face" />
      {children}
    </Icon>
  );
}

const cheeks = (
  <g className="fill-primary" fillOpacity=".5" stroke="none">
    <ellipse cx="7.4" cy="14.2" rx="1.6" ry="1.05" />
    <ellipse cx="16.6" cy="14.2" rx="1.6" ry="1.05" />
  </g>
);

const eyes = (cy: number) => (
  <g fill="currentColor" stroke="none">
    <circle cx="9.2" cy={cy} r="1.2" />
    <circle cx="14.8" cy={cy} r="1.2" />
  </g>
);

export function HappyIcon() {
  return (
    <MoodIcon>
      {cheeks}
      <path d="M7.8 11.2c.6-1.1 2.2-1.1 2.8 0M13.4 11.2c.6-1.1 2.2-1.1 2.8 0" />
      <path
        d="M8.4 13.4h7.2a3.6 3.6 0 0 1-7.2 0Z"
        fill="currentColor"
        stroke="none"
      />
    </MoodIcon>
  );
}

export function CalmIcon() {
  return (
    <MoodIcon>
      {cheeks}
      <path d="M7.6 10.8c.8.7 2 .7 2.8 0M13.6 10.8c.8.7 2 .7 2.8 0" />
      <path d="M9.8 15c1.3.9 3.1.9 4.4 0" />
    </MoodIcon>
  );
}

export function NeutralIcon() {
  return (
    <MoodIcon>
      {eyes(11.2)}
      <path d="M9 15.6h6" />
    </MoodIcon>
  );
}

export function IrritableIcon() {
  return (
    <MoodIcon>
      <path d="M7.4 8.2l2.9 1.4M16.6 8.2l-2.9 1.4" />
      {eyes(11.6)}
      <rect x="8.6" y="14.4" width="6.8" height="2.8" rx="1.4" />
      <path d="M8.8 15.8h6.4" />
    </MoodIcon>
  );
}

export function AnxiousIcon() {
  return (
    <MoodIcon>
      <circle cx="9" cy="10.6" r="1.5" />
      <circle cx="15" cy="10.6" r="1.5" />
      <path d="M7.8 15.8c.9-1.1 1.9-1.1 2.8 0s1.9 1.1 2.8 0 1.9-1.1 2.8 0" />
    </MoodIcon>
  );
}

export function SadIcon() {
  return (
    <MoodIcon>
      <path d="M7.4 8.9l2.8-1M16.6 8.9l-2.8-1" />
      {eyes(11.2)}
      <path d="M9.4 16.4c1.5-1.3 3.7-1.3 5.2 0" />
    </MoodIcon>
  );
}

export function SensitiveIcon() {
  return (
    <MoodIcon>
      <g fill="currentColor" stroke="none">
        <circle cx="8.8" cy="11.6" r="2.3" />
        <circle cx="15.2" cy="11.6" r="2.3" />
      </g>
      <g className="fill-mood-face" stroke="none">
        <circle cx="8.1" cy="10.8" r=".85" />
        <circle cx="14.5" cy="10.8" r=".85" />
      </g>
      <path d="M7 7.6l2-.8M17 7.6l-2-.8M10.6 16.8c.8-.7 2-.7 2.8 0" />
    </MoodIcon>
  );
}

export function MoodSwingsIcon() {
  return (
    <Icon className="size-7 text-butter-foreground">
      <circle cx="16" cy="7.8" r="5.8" className="fill-mood-face" />
      <path d="M14.4 6.4v.1M17.9 6.4v.1M14.8 10c.7-.7 2.2-.7 2.9 0" />
      <circle cx="8.6" cy="15" r="6.2" className="fill-mood-face" />
      <path d="M6.4 13.6v.1M10.8 13.6v.1M6 16.4c1 1.7 4.2 1.7 5.2 0" />
    </Icon>
  );
}

export function SymptomsIcon() {
  return (
    <Icon className="size-7" strokeWidth="1.9">
      <path d="M13 3 7 13h5l-1 8 6-10h-5l1-8Z" />
    </Icon>
  );
}
