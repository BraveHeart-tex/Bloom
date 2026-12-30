import {
  currentProtectionMethodVocabularyVersion,
  type ProtectionMethod,
  protectionMethodVocabularies,
} from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { CheckIcon, ChevronIcon } from "#ui/icons";
import { ToggleGroup, ToggleGroupItem } from "#ui/toggle-group";
import { weekdayDate } from "../../src/app/dates.ts";
import { Card, Segments } from "../../src/app/day-choices.tsx";
import { RefusedBadge, SavingStatus } from "../../src/app/period-saving.tsx";
import {
  activities,
  type Answers,
  blank,
  day,
  detailsOf,
  orgasms,
} from "./encounters.ts";
import { methodDrawings } from "./method-icons.tsx";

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

export type FormLook = "all-open" | "short" | "group-rows";

interface MethodsProps {
  readonly chosen: readonly ProtectionMethod[];
  readonly onToggle: (method: ProtectionMethod) => void;
}

export function DraftForm({
  look,
  answers = blank,
  isEdit = false,
  isOpened = false,
  startsAt,
  status,
  isRefused = false,
  band,
  children,
}: {
  readonly look: FormLook;
  readonly answers?: Answers;
  readonly isEdit?: boolean;
  readonly isOpened?: boolean;
  readonly startsAt?: "protection" | undefined;
  readonly status?: "saving" | "not-saved";
  readonly isRefused?: boolean;
  readonly band?: ReactNode;
  readonly children?: ReactNode;
}) {
  const [{ activity, orgasm, methods }, setAnswers] = useState(answers);
  const onToggle = (method: ProtectionMethod) => {
    setAnswers((current) => ({
      ...current,
      methods: current.methods.includes(method)
        ? current.methods.filter((other) => other !== method)
        : method === exclusive
          ? [exclusive]
          : [...current.methods.filter((other) => other !== exclusive), method],
    }));
  };
  const props = { chosen: methods, onToggle };
  return (
    <Drawer open disablePointerDismissal>
      <DrawerContent
        size="full"
        className="pb-[max(1.25rem,var(--inset-bottom))]"
      >
        <div className="sticky top-0 z-10 shrink-0 border-b border-border bg-background px-4 pt-1.5 pb-2">
          <div className="flex items-center justify-between">
            <Button
              variant="link"
              size="compact"
              className="-ml-1.5 font-extrabold"
            >
              Cancel
            </Button>
            <Button
              variant="secondary"
              size="compact"
              className="px-5 font-black"
              disabled={isRefused}
            >
              Done
            </Button>
          </div>
          <div className="mt-1 flex items-center justify-between gap-3 pl-2">
            <DrawerTitle>
              {isEdit ? "Edit encounter" : "New encounter"}
            </DrawerTitle>
            {isEdit && look === "group-rows" && (
              <Button
                variant="link"
                size="compact"
                className="font-black text-destructive underline"
              >
                Delete
              </Button>
            )}
          </div>
          <div className="mt-0.5 flex min-h-5 items-center justify-between gap-3 px-2 text-sm font-extrabold">
            <span className="text-muted-foreground">
              {weekdayDate(day, "short")}
            </span>
            {status === "saving" && <SavingStatus />}
            {status === "not-saved" && (
              <span className="flex items-center gap-1.5 text-destructive">
                <RefusedBadge className="size-5 text-xs" />
                Not saved
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-3 px-5 pt-3 pb-5">
          <section
            aria-label="Details"
            className="@container flex flex-col gap-3.5 rounded-2xl bg-card p-4 text-card-foreground shadow-card"
          >
            <div className="flex flex-col gap-2">
              <h3 className="text-md font-black">Activity</h3>
              <Segments
                name="Activity"
                choices={activities}
                chosen={activity}
                unsaved={undefined}
                className="text-md"
                onChoose={(value) => {
                  setAnswers((current) => ({ ...current, activity: value }));
                }}
              />
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-md font-black">Orgasm</h3>
              <Segments
                name="Orgasm"
                choices={orgasms}
                chosen={orgasm}
                unsaved={undefined}
                className="text-md"
                onChoose={(value) => {
                  setAnswers((current) => ({ ...current, orgasm: value }));
                }}
              />
            </div>
          </section>
          <div
            ref={(element) => {
              if (element && startsAt)
                requestAnimationFrame(() => {
                  element.scrollIntoView({ block: "start" });
                });
            }}
            className="scroll-mt-32"
          >
            <Card title="Protection">
              {look === "all-open" && <AllGroups {...props} />}
              {look === "short" && (
                <ShortMethods {...props} isOpened={isOpened} />
              )}
              {look === "group-rows" && (
                <GroupRows {...props} isOpened={isOpened} />
              )}
              <div className="flex flex-col gap-2">
                <GroupName>Or</GroupName>
                <Methods {...props} name="Or" methods={[exclusive]} isWide />
              </div>
            </Card>
          </div>
          <p className="mx-4 text-sm leading-[1.4] text-muted-foreground">
            Everything here is optional. To clear an answer, tap it again.
          </p>
          {isEdit && look === "short" && (
            <Button
              variant="link"
              size="compact"
              className="self-center font-black text-destructive underline"
            >
              Delete encounter
            </Button>
          )}
        </div>
        {band && (
          <div className="sticky bottom-[calc(-1*max(1.25rem,var(--inset-bottom)))] z-10 mt-auto -mb-[max(1.25rem,var(--inset-bottom))] flex flex-col gap-2 border-t border-border bg-background px-5 pt-3 pb-[max(0.75rem,var(--inset-bottom))]">
            {band}
          </div>
        )}
        {children}
      </DrawerContent>
    </Drawer>
  );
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
  onToggle,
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
      className={cn("gap-y-2", isWide && "grid-cols-1")}
    >
      {methods.map((method) => (
        <MethodTile key={method} method={method} onToggle={onToggle} />
      ))}
    </ToggleGroup>
  );
}

function MethodTile({
  method,
  onToggle,
}: {
  readonly method: ProtectionMethod;
  readonly onToggle: MethodsProps["onToggle"];
}) {
  const { label, drawing } = methodDrawings[method];
  return (
    <ToggleGroupItem
      variant="wide-tile"
      value={method}
      className="relative min-h-14 gap-2 rounded-lg bg-card-muted px-2 py-1.5 text-sm leading-[1.2] font-bold outline-ring data-pressed:font-black data-pressed:outline-[2.5px] data-pressed:-outline-offset-1"
      onPressedChange={() => {
        onToggle(method);
      }}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-sm",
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

function AllGroups(props: MethodsProps) {
  return groups.map(({ kind, methods }) => (
    <div key={kind} className="flex flex-col gap-2">
      <GroupName>{kinds[kind].name}</GroupName>
      <Methods {...props} name={kinds[kind].name} methods={methods} />
    </div>
  ));
}

function Turn({ isOpen }: { readonly isOpen: boolean }) {
  return (
    <span
      className={cn(
        "shrink-0 text-muted-foreground",
        isOpen ? "-rotate-90" : "rotate-90",
      )}
    >
      <ChevronIcon />
    </span>
  );
}

function ShortMethods({
  isOpened,
  ...props
}: MethodsProps & { readonly isOpened: boolean }) {
  const [isOpen, setIsOpen] = useState(isOpened);
  const [kept] = useState(props.chosen);
  const shown = [...new Set([...kept, ...props.chosen])].filter(
    (method) => method !== exclusive,
  );
  return (
    <>
      {isOpen ? (
        <AllGroups {...props} />
      ) : (
        shown.length > 0 && (
          <Methods {...props} name="Chosen methods" methods={shown} />
        )
      )}
      <button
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
        <Turn isOpen={isOpen} />
      </button>
    </>
  );
}

function GroupRows({
  isOpened,
  ...props
}: MethodsProps & { readonly isOpened: boolean }) {
  const [open, setOpen] = useState<Kind | undefined>(
    isOpened ? "barrier" : undefined,
  );
  return (
    <div className="-my-1.5 divide-y divide-border">
      {groups.map(({ kind, methods }) => {
        const inGroup = props.chosen.filter((method) =>
          (methods as readonly ProtectionMethod[]).includes(method),
        );
        return (
          <div key={kind} className="flex flex-col">
            <button
              type="button"
              aria-expanded={open === kind}
              className="flex min-h-12 items-center gap-3 text-left font-extrabold"
              onClick={() => {
                setOpen(open === kind ? undefined : kind);
              }}
            >
              <span className="flex-1">{kinds[kind].name}</span>
              <span className="text-right text-sm font-semibold text-muted-foreground">
                {detailsOf({ methods: inGroup })}
              </span>
              <Turn isOpen={open === kind} />
            </button>
            {open === kind && (
              <div className="pt-1 pb-3">
                <Methods {...props} name={kinds[kind].name} methods={methods} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
