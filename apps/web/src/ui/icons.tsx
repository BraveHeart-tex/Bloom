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
