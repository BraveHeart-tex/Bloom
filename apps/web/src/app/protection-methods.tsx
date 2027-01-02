import {
  currentProtectionMethodVocabularyVersion,
  type ProtectionMethod,
  protectionMethodVocabularies,
} from "@bloom/domain";
import { cn } from "cn";
import { AnimatePresence } from "motion/react";
import { useRef, useState } from "react";
import { CheckIcon, ChevronIcon } from "#ui/icons";
import { ToggleGroup, ToggleGroupItem } from "#ui/toggle-group";
import { Fading, FollowingHeight } from "../motion/in-place.tsx";
import { Card } from "./day-choices.tsx";
import { methodDrawings } from "./method-drawings.tsx";

const { groups, exclusive } =
  protectionMethodVocabularies[currentProtectionMethodVocabularyVersion];

type Kind = (typeof groups)[number]["kind"];

const kinds: Record<Kind, { readonly name: string; readonly colors: string }> =
  {
    barrier: { name: "Barrier", colors: "bg-sky text-sky-foreground" },
    hormonal: { name: "Hormonal", colors: "bg-lilac text-lilac-foreground" },
    "non-hormonal": {
      name: "Non-hormonal",
      colors: "bg-mint text-mint-foreground",
    },
    "after-sex": {
      name: "After sex",
      colors: "bg-butter text-butter-foreground",
    },
    other: { name: "Other", colors: "bg-secondary text-secondary-foreground" },
  };

const colorsOf = (method: ProtectionMethod) => {
  const group = groups.find(({ methods }) =>
    (methods as readonly ProtectionMethod[]).includes(method),
  );
  return kinds[group?.kind ?? "other"].colors;
};

function toggled(
  chosen: readonly ProtectionMethod[],
  method: ProtectionMethod,
) {
  if (chosen.includes(method))
    return chosen.filter((other) => other !== method);
  return method === exclusive
    ? [exclusive]
    : [...chosen.filter((other) => other !== exclusive), method];
}

interface MethodsProps {
  readonly chosen: readonly ProtectionMethod[];
  readonly onChange: (chosen: readonly ProtectionMethod[]) => void;
}

export function ProtectionCard(props: MethodsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const [saved] = useState(props.chosen);
  const shown = [...new Set([...saved, ...props.chosen])].filter(
    (method) => method !== exclusive,
  );
  return (
    <Card title="Protection">
      <FollowingHeight speed="medium" className="-mt-3.5">
        <AnimatePresence initial={false}>
          {isOpen ? (
            <Fading
              key="all"
              speed="medium"
              className="flex flex-col gap-3.5 pt-3.5"
            >
              <AllMethods {...props} />
            </Fading>
          ) : (
            shown.length > 0 && (
              <Fading key="chosen" speed="medium" className="pt-3.5">
                <Methods
                  {...props}
                  name="Chosen methods"
                  methods={shown}
                  onChange={(chosen) => {
                    if (
                      !shown.every((method) =>
                        [...saved, ...chosen].includes(method),
                      )
                    )
                      opener.current?.focus({ preventScroll: true });
                    props.onChange(chosen);
                  }}
                />
              </Fading>
            )
          )}
        </AnimatePresence>
      </FollowingHeight>
      <button
        ref={opener}
        type="button"
        aria-expanded={isOpen}
        className="flex min-h-12 items-center justify-between gap-3 rounded-lg bg-card-muted px-3.5 text-left font-extrabold text-accent-foreground"
        onClick={() => {
          setIsOpen(!isOpen);
        }}
      >
        {isOpen
          ? "Show fewer"
          : shown.length > 0
            ? "Show all methods"
            : "Choose methods"}
        <span
          className={cn(
            "shrink-0 text-muted-foreground",
            isOpen ? "-rotate-90" : "rotate-90",
          )}
        >
          <ChevronIcon />
        </span>
      </button>
      <div className="flex flex-col gap-2">
        <GroupName>Or</GroupName>
        <Methods {...props} name="Or" methods={[exclusive]} isWide />
      </div>
    </Card>
  );
}

function AllMethods(props: MethodsProps) {
  return groups.map(({ kind, methods }) => (
    <div key={kind} className="flex flex-col gap-2">
      <GroupName>{kinds[kind].name}</GroupName>
      <Methods {...props} name={kinds[kind].name} methods={methods} />
    </div>
  ));
}

function GroupName({ children }: { readonly children: string }) {
  return (
    <h4 className="text-xs font-black tracking-[0.06em] text-muted-foreground uppercase">
      {children}
    </h4>
  );
}

function Methods({
  name,
  methods,
  chosen,
  onChange,
  isWide = false,
}: MethodsProps & {
  readonly name: string;
  readonly methods: readonly ProtectionMethod[];
  readonly isWide?: boolean;
}) {
  return (
    <ToggleGroup
      variant="wide-tile"
      aria-label={name}
      multiple
      value={[...chosen]}
      className={cn(
        "gap-y-2 @max-[17rem]:grid-cols-1",
        isWide && "grid-cols-1",
      )}
    >
      {methods.map((method) => (
        <MethodTile
          key={method}
          method={method}
          onPressedChange={() => {
            onChange(toggled(chosen, method));
          }}
        />
      ))}
    </ToggleGroup>
  );
}

function MethodTile({
  method,
  onPressedChange,
}: {
  readonly method: ProtectionMethod;
  readonly onPressedChange: () => void;
}) {
  const { label, drawing } = methodDrawings[method];
  return (
    <ToggleGroupItem
      variant="wide-tile"
      value={method}
      className="relative min-h-14 gap-2 rounded-lg bg-card-muted px-2 py-1.5 text-sm leading-[1.2] font-bold outline-ring data-pressed:font-black data-pressed:outline-[2.5px] data-pressed:-outline-offset-1 narrow:gap-1.5 narrow:px-1.5 narrow:text-xs"
      onPressedChange={onPressedChange}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-sm narrow:size-8",
          colorsOf(method),
        )}
      >
        <svg
          className="size-5.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {drawing}
        </svg>
      </span>
      <span className="min-w-0">{label}</span>
      <span className="absolute -top-1.5 -right-1.5 hidden size-5.5 items-center justify-center rounded-full border-2 border-card bg-ring text-card group-data-pressed/toggle:flex">
        <CheckIcon className="size-3" strokeWidth="3.6" />
      </span>
    </ToggleGroupItem>
  );
}
