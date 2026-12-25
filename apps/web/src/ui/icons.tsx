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

export function CheckIcon() {
  return (
    <Icon className="size-2.75" strokeWidth="4">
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

export function LoggedIcon() {
  return (
    <Icon
      className="size-3 fill-butter-foreground"
      viewBox="0 0 12 12"
      stroke="none"
    >
      <circle cx="6" cy="6" r="4" />
    </Icon>
  );
}
