import { cn } from "cn";
import { useIsPresent } from "motion/react";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { OfflineIcon } from "#ui/icons";
import { MovingMessage } from "./moving-message.tsx";

function useLeavingPlace() {
  const isLeaving = !useIsPresent();
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ top: 0, left: 0, width: 0 });
  useLayoutEffect(() => {
    if (!isLeaving || !ref.current) return;
    const { offsetTop, offsetLeft, offsetWidth } = ref.current;
    setPlace({ top: offsetTop, left: offsetLeft, width: offsetWidth });
  }, [isLeaving]);
  const isPlaced = isLeaving && place.width > 0;
  return {
    ref,
    style: isPlaced
      ? ({ ...place, position: "absolute", bottom: "auto", margin: 0 } as const)
      : {},
  };
}

export function FloatingAlert({
  isOffline = false,
  className,
  children,
}: {
  readonly isOffline?: boolean;
  readonly className: string;
  readonly children: ReactNode;
}) {
  const leavingPlace = useLeavingPlace();
  return (
    <MovingMessage
      {...leavingPlace}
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
    </MovingMessage>
  );
}
