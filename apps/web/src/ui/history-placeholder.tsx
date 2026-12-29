import { cn } from "cn";

export function HistoryPlaceholder({
  className,
}: {
  readonly className: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("history-placeholder rounded-full bg-muted", className)}
    />
  );
}
