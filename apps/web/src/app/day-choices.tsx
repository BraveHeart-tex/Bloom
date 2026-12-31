import { cn } from "cn";
import { type ReactNode, type Ref, useId } from "react";
import { CheckIcon } from "#ui/icons";
import { ToggleGroup, ToggleGroupItem } from "#ui/toggle-group";
import { RefusedBadge } from "./period-saving.tsx";

export interface Choice<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

export const narrowTiles = "@max-[17rem]:grid-cols-2";

export function Card({
  title,
  ref,
  children,
}: {
  readonly title: string;
  readonly ref?: Ref<HTMLElement> | undefined;
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      ref={ref}
      aria-labelledby={id}
      className="@container flex flex-col gap-3.5 rounded-2xl bg-card p-4 text-card-foreground shadow-card"
    >
      <h3 id={id} className="text-xl leading-5.5 font-black">
        {title}
      </h3>
      {children}
    </section>
  );
}

const unsavedName = <span className="sr-only">, not saved</span>;

const subjectColors = {
  flow: "text-secondary-foreground group-data-pressed/toggle:bg-secondary",
  symptoms: "text-butter-foreground group-data-pressed/toggle:bg-butter",
  mood: "text-mint-foreground group-data-pressed/toggle:bg-mint",
  energy: "text-muted-foreground group-data-pressed/toggle:bg-lilac",
};

function CheckBadge({ className }: { readonly className: string }) {
  return (
    <span
      className={cn(
        "absolute hidden size-5.5 items-center justify-center rounded-full border-2 border-card bg-ring text-card group-data-pressed/toggle:flex",
        className,
      )}
    >
      <CheckIcon className="size-3" strokeWidth="3.6" />
    </span>
  );
}

export function Tile({
  value,
  label,
  detail,
  icon,
  subject,
  isUnsaved,
  ref,
  onPressedChange,
}: Choice<string> & {
  readonly detail?: string | undefined;
  readonly icon: ReactNode;
  readonly subject: keyof typeof subjectColors;
  readonly isUnsaved: boolean;
  readonly ref?: Ref<HTMLButtonElement> | undefined;
  readonly onPressedChange: (isPressed: boolean) => void;
}) {
  return (
    <ToggleGroupItem
      ref={ref}
      variant="tile"
      value={value}
      onPressedChange={onPressedChange}
    >
      <span
        className={cn(
          "relative flex size-12 shrink-0 items-center justify-center rounded-md bg-card-muted",
          subjectColors[subject],
          isUnsaved && "outline-[2.5px] outline-offset-2 outline-destructive",
        )}
      >
        {icon}
        {isUnsaved ? (
          <RefusedBadge className="absolute -top-2.25 -right-2.25 size-5 text-xs" />
        ) : (
          <CheckBadge className="-top-2 -right-2" />
        )}
      </span>
      <span>
        {label}
        {isUnsaved && unsavedName}
        {detail && (
          <>
            {" "}
            <span className="block pt-0.5 text-muted-foreground">{detail}</span>
          </>
        )}
      </span>
    </ToggleGroupItem>
  );
}

export function PhotoTile({
  value,
  label,
  note,
  photo,
  isUnsaved,
  onPressedChange,
}: Choice<string> & {
  readonly note: string;
  readonly photo: string;
  readonly isUnsaved: boolean;
  readonly onPressedChange: (isPressed: boolean) => void;
}) {
  return (
    <ToggleGroupItem
      variant="wide-tile"
      value={value}
      className={cn(
        "relative gap-2 rounded-xl bg-card-muted p-1.5 data-pressed:bg-sky",
        isUnsaved &&
          "before:absolute before:inset-0 before:rounded-xl before:outline-[2.5px] before:outline-destructive",
      )}
      onPressedChange={onPressedChange}
    >
      <img
        src={photo}
        alt=""
        className="size-10 shrink-0 rounded-full object-cover"
      />
      <span className="flex min-w-0 flex-col gap-0.5 text-sm leading-tight">
        <span>
          {label}
          {isUnsaved && unsavedName}
        </span>{" "}
        <span className="text-xs font-semibold text-muted-foreground group-data-pressed/toggle:text-foreground">
          {note}
        </span>
      </span>
      {isUnsaved ? (
        <RefusedBadge className="absolute -top-1.75 -right-1.75 size-5 text-xs" />
      ) : (
        <CheckBadge className="-top-1.5 -right-1.5" />
      )}
    </ToggleGroupItem>
  );
}

export function Segments<Value extends string>({
  name,
  choices,
  chosen,
  unsaved,
  className,
  onChoose,
}: {
  readonly name: string;
  readonly choices: readonly Choice<Value>[];
  readonly chosen: Value | undefined;
  readonly unsaved: Value | undefined;
  readonly className?: string;
  readonly onChoose: (value: Value | undefined) => void;
}) {
  return (
    <ToggleGroup
      variant="segment"
      aria-label={name}
      value={chosen ? [chosen] : []}
      className={className}
    >
      {choices.map(({ value, label }) => (
        <ToggleGroupItem
          key={value}
          variant="segment"
          value={value}
          className="@max-[17rem]:px-0"
          onPressedChange={(isPressed) => {
            onChoose(isPressed ? value : undefined);
          }}
        >
          <span
            className={cn(
              "flex h-9 w-full items-center justify-center gap-1 rounded-full px-2 @max-[17rem]:gap-0.5 @max-[17rem]:px-0.5 group-data-pressed/toggle:bg-card group-data-pressed/toggle:shadow-control",
              unsaved === value &&
                "outline-[2.5px] -outline-offset-1 outline-destructive group-data-pressed/toggle:shadow-none",
            )}
          >
            {unsaved === value ? (
              <RefusedBadge className="size-4.5 text-xs" />
            ) : (
              chosen === value && (
                <CheckIcon className="size-3.5" strokeWidth="3.2" />
              )
            )}
            {label}
            {unsaved === value && unsavedName}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
