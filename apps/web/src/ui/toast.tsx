import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { useEffect } from "react";
import { Button } from "#ui/button";

export function Toaster(props: ToastPrimitive.Provider.Props) {
  return <ToastPrimitive.Provider {...props} />;
}

export function Toast({
  title,
  action,
  onAction,
}: {
  readonly title: string;
  readonly action: string;
  readonly onAction: () => void;
}) {
  const { add, close, toasts } = ToastPrimitive.useToastManager();
  useEffect(() => {
    const id = add({ title, timeout: 0 });
    return () => {
      close(id);
    };
  }, [add, close, title]);

  return (
    <ToastPrimitive.Viewport className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,var(--inset-bottom))] z-10">
      {toasts
        .filter(({ transitionStatus }) => transitionStatus !== "ending")
        .map((toast) => (
          <ToastPrimitive.Root
            key={toast.id}
            toast={toast}
            swipeDirection={[]}
            className="pointer-events-auto absolute inset-x-5 bottom-0 flex min-h-14 items-center justify-between gap-3 rounded-full bg-foreground py-1.5 pr-1.5 pl-5 text-card shadow-floating"
          >
            <ToastPrimitive.Title className="text-base font-extrabold" />
            <ToastPrimitive.Action
              render={
                <Button
                  variant="link"
                  size="compact"
                  className="min-w-11 px-4 font-black text-inverse-accent active:bg-transparent"
                />
              }
              onClick={onAction}
            >
              {action}
            </ToastPrimitive.Action>
          </ToastPrimitive.Root>
        ))}
    </ToastPrimitive.Viewport>
  );
}
