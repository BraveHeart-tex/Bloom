import { NumberField } from "@base-ui/react/number-field";
import { cn } from "cn";
import { PlusIcon } from "#ui/icons";
import { RefusedBadge } from "../../src/app/period-saving.tsx";

const round =
  "flex items-center justify-center rounded-full bg-secondary text-secondary-foreground active:bg-secondary-pressed";

export function LengthStepper({
  start,
  size,
  isRefused = false,
}: {
  readonly start: number;
  readonly size: "large" | "row";
  readonly isRefused?: boolean;
}) {
  const isLarge = size === "large";
  const button = cn(round, isLarge ? "size-14" : "size-11");
  return (
    <NumberField.Root defaultValue={start} min={15} max={90}>
      <NumberField.Group
        className={cn(
          "flex items-center",
          isLarge ? "justify-between" : "gap-1",
        )}
      >
        <NumberField.Decrement aria-label="One day less" className={button}>
          <svg
            aria-hidden="true"
            className="size-5"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          >
            <path d="M5 12h14" />
          </svg>
        </NumberField.Decrement>
        <span
          className={cn(
            "relative flex flex-col items-center",
            isLarge && "rounded-2xl border-2 px-7 py-2.5",
            isLarge &&
              (isRefused ? "border-destructive" : "border-transparent"),
          )}
        >
          <NumberField.Input
            aria-label="Cycle length in days"
            className={cn(
              "bg-transparent text-center font-black",
              isLarge ? "w-24 text-7xl" : "h-11 w-11 text-2xl",
            )}
          />
          {isLarge && (
            <span className="text-lg font-extrabold text-muted-foreground">
              days
            </span>
          )}
          {isRefused && (
            <RefusedBadge className="absolute -top-2 -right-2 size-6 text-base" />
          )}
        </span>
        <NumberField.Increment aria-label="One day more" className={button}>
          <PlusIcon />
        </NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>
  );
}
