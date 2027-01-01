import { cn } from "cn";

export function Band({
  days,
  index,
  column,
  className,
}: {
  readonly days: readonly boolean[];
  readonly index: number;
  readonly column: number;
  readonly className: string;
}) {
  return (
    days[index] && (
      <span
        className={cn(
          "absolute inset-x-0 inset-y-0.5",
          (column === 0 || !days[index - 1]) && "rounded-l-full",
          (column === 6 || !days[index + 1]) && "rounded-r-full",
          className,
        )}
      />
    )
  );
}
