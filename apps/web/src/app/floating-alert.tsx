import { cn } from "cn";
import type { ReactNode } from "react";
import { OfflineIcon } from "#ui/icons";

export function FloatingAlert({
  isOffline = false,
  className,
  children,
}: {
  readonly isOffline?: boolean;
  readonly className: string;
  readonly children: ReactNode;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "sticky z-10 mx-4 flex min-h-16 items-center gap-3 rounded-2xl bg-card py-2.5 pr-2.5 pl-3.5 shadow-floating ring-2",
        isOffline ? "ring-butter-foreground" : "ring-destructive",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full font-black [&_svg]:size-5",
          isOffline
            ? "bg-butter text-butter-foreground"
            : "bg-blush text-destructive",
        )}
      >
        {isOffline ? <OfflineIcon /> : "!"}
      </span>
      {children}
    </div>
  );
}
