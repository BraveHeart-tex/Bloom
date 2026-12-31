import { type ReactNode, useRef, useSyncExternalStore } from "react";
import { Button } from "#ui/button";
import { CheckIcon, ClockIcon, DownloadIcon } from "#ui/icons";
import type { OfflineReadiness, Readiness } from "../pwa/offline-readiness.ts";

const looks: Record<
  Readiness,
  {
    readonly tint: string;
    readonly icon: ReactNode;
    readonly value: string;
    readonly note: string;
  }
> = {
  "not-yet": {
    tint: "bg-muted text-muted-foreground",
    icon: <ClockIcon />,
    value: "Not ready yet",
    note: "Keep Bloom open while you’re online to get it ready.",
  },
  preparing: {
    tint: "bg-sky text-sky-foreground",
    icon: <DownloadIcon />,
    value: "Getting ready",
    note: "Keep Bloom open and stay online until this is done.",
  },
  ready: {
    tint: "bg-mint text-mint-foreground",
    icon: <CheckIcon className="size-4.5" strokeWidth="3" />,
    value: "Ready",
    note: "Bloom opens without internet. This is not a backup of your history.",
  },
  failed: {
    tint: "bg-blush text-destructive",
    icon: <span className="text-xl font-black">!</span>,
    value: "Not ready",
    note: "Something didn’t download. Check your connection, then try again. Tracking still works.",
  },
};

export function OfflineUse({
  readiness,
}: {
  readonly readiness: OfflineReadiness;
}) {
  const state = useSyncExternalStore(readiness.subscribe, readiness.current);
  const row = useRef<HTMLDivElement>(null);
  const { tint, icon, value, note } = looks[state];
  return (
    <>
      <div className="divide-y divide-border rounded-xl bg-card shadow-card">
        <div
          ref={row}
          tabIndex={-1}
          className="flex min-h-13 items-center gap-3 rounded-t-xl pr-3.5 pl-3 font-bold last:rounded-b-xl focus-visible:-outline-offset-2"
        >
          <span
            aria-hidden="true"
            className={`flex size-8 shrink-0 items-center justify-center rounded-sm ${tint}`}
          >
            {icon}
          </span>
          <span className="flex-1">Offline use</span>
          <span role="status" className="text-md text-muted-foreground">
            {value}
          </span>
        </div>
        {state === "failed" && (
          <Button
            variant="ghost"
            size="compact"
            className="w-full"
            onClick={() => {
              row.current?.focus();
              readiness.tryAgain();
            }}
          >
            Try again
          </Button>
        )}
      </div>
      <p className="mx-3.5 text-xs leading-[1.35] font-bold text-muted-foreground">
        {note}
      </p>
    </>
  );
}
