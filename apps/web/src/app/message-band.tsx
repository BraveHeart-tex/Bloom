import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
} from "react";
import { Toast, Toaster } from "#ui/toast";
import { MovingMessage } from "./moving-message.tsx";
import { RefusedBadge } from "./period-saving.tsx";

const focusRingRoom = 12;
const givesWayToNext =
  "inert:not-last:absolute inert:not-last:inset-x-5 inert:[:has(>:not([inert]))>&]:absolute inert:[:has(>:not([inert]))>&]:inset-x-5";

export function MessageBand({
  message,
  lastUsed,
  children,
}: {
  readonly message: unknown;
  readonly lastUsed: RefObject<Element | null>;
  readonly children: ReactNode;
}) {
  const band = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const shown = band.current;
    const sheet = shown?.parentElement;
    if (!shown || !sheet) return undefined;
    const keepClear = new ResizeObserver(() => {
      const { top, bottom, height } = shown.getBoundingClientRect();
      sheet.style.scrollPaddingBottom =
        height > 0 ? `${String(height + focusRingRoom)}px` : "";
      const control = lastUsed.current?.getBoundingClientRect();
      if (control && control.top < bottom && control.bottom > top)
        lastUsed.current?.scrollIntoView({ block: "nearest" });
    });
    keepClear.observe(shown);
    return () => {
      keepClear.disconnect();
      sheet.style.scrollPaddingBottom = "";
    };
  }, [message, lastUsed]);
  return (
    <div
      ref={band}
      className="not-has-[>:not([inert])]:pointer-events-none not-has-[>:not([inert])]:border-transparent not-has-[>:not([inert])]:bg-transparent transition-colors duration-small ease-small motion-reduce:transition-none empty:hidden sticky bottom-[calc(-1*max(1.25rem,var(--inset-bottom)))] z-10 mt-auto -mb-[max(1.25rem,var(--inset-bottom))] flex flex-col gap-2 border-t border-border bg-background px-5 pt-3 pb-[max(0.75rem,var(--inset-bottom))]"
    >
      {children}
    </div>
  );
}

export function BandToast(props: ComponentProps<typeof Toast>) {
  return (
    <MovingMessage className={givesWayToNext}>
      <Toaster>
        <Toast {...props} />
      </Toaster>
    </MovingMessage>
  );
}

export function BandAlert({
  title,
  detail,
  children,
}: {
  readonly title: string;
  readonly detail?: string | undefined;
  readonly children: ReactNode;
}) {
  return (
    <MovingMessage
      role="alert"
      className={`${givesWayToNext} flex min-h-14 items-center gap-3 rounded-2xl bg-card py-1.5 pr-3 pl-3.5 text-card-foreground ring-2 ring-destructive`}
    >
      <RefusedBadge className="size-8 text-base" />
      <div className="min-w-0 flex-1 leading-[1.3]">
        <p className="font-extrabold">{title}</p>
        {detail && (
          <p className="text-sm font-semibold text-muted-foreground">
            {detail}
          </p>
        )}
      </div>
      {children}
    </MovingMessage>
  );
}
