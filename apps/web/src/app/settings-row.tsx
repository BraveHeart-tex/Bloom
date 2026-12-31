import { cn } from "cn";
import type { ReactNode, Ref } from "react";

export function SettingsRow({
  ref,
  className,
  icon,
  onClick,
  children,
}: {
  readonly ref?: Ref<HTMLButtonElement>;
  readonly className?: string;
  readonly icon: ReactNode;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        "flex min-h-11.5 w-full items-center gap-3 py-1.5 pr-3.5 pl-3 text-left font-bold first:rounded-t-xl last:rounded-b-xl focus-visible:-outline-offset-2",
        className,
      )}
      onClick={onClick}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-accent text-accent-foreground">
        {icon}
      </span>
      {children}
    </button>
  );
}
