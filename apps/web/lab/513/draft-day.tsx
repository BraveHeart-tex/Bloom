import type {
  DailyObservation,
  Discharge,
  Symptom,
  SymptomIntensity,
} from "@bloom/domain";
import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { type ReactNode, useRef, useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "#ui/accordion";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import {
  BloatingIcon,
  BreastTendernessIcon,
  CheckIcon,
  ChevronDownIcon,
  CrampsIcon,
  HeadacheIcon,
  NoFlowIcon,
} from "#ui/icons";
import { ToggleGroup, ToggleGroupItem } from "#ui/toggle-group";
import type { Mood } from "../../src/app/day-autosave.ts";
import { Segments } from "../../src/app/day-choices.tsx";
import {
  discharges,
  energies,
  moods,
  noTextures,
  textures,
} from "../../src/app/day-rows.tsx";
import { SaveStatus } from "../../src/app/day-logging.tsx";
import { weekdayDate } from "../../src/app/dates.ts";
import { RefusedBadge } from "../../src/app/period-saving.tsx";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import creamy from "./creamy.webp";
import {
  BatteryIcon,
  OneDropIcon,
  ThreeDropsIcon,
  TwoDropsIcon,
} from "./draft-icons.tsx";
import sticky from "./sticky.webp";
import stretchy from "./stretchy.webp";
import watery from "./watery.webp";

export type Direction = "A" | "B" | "C" | "G";

const hasBadge = (direction: Direction) =>
  direction === "A" || direction === "G";
type Field = "Flow" | "Symptoms" | "Mood" | "Energy" | "Discharge";
type Subject = "flow" | "symptoms" | "mood" | "energy" | "discharge";
type DischargeValue = Discharge[number];

interface Answers {
  readonly flow?: DailyObservation["flow"] | undefined;
  readonly spotting?: DailyObservation["spotting"] | undefined;
  readonly symptoms?: Partial<
    Record<Symptom, SymptomIntensity | "unspecified" | undefined>
  >;
  readonly mood?: readonly Mood[];
  readonly energy?: DailyObservation["energy"] | undefined;
  readonly discharge?: readonly DischargeValue[];
}

type Message =
  | { readonly kind: "slow" }
  | { readonly kind: "failed"; readonly text: string }
  | { readonly kind: "undo"; readonly text: string };

export interface DraftDay {
  readonly day: string;
  readonly period?: { readonly dates: string; readonly note?: string };
  readonly future?: string;
  readonly answers?: Answers;
  readonly open?: Field;
  readonly editing?: Symptom;
  readonly focusOpen?: boolean;
  readonly unsaved?: string;
  readonly message?: Message;
}

const fields: readonly Field[] = [
  "Flow",
  "Symptoms",
  "Mood",
  "Energy",
  "Discharge",
];

const flows = [
  { value: "no-flow", label: "None", icon: <NoFlowIcon /> },
  { value: "light", label: "Light", icon: <OneDropIcon /> },
  { value: "medium", label: "Medium", icon: <TwoDropsIcon /> },
  { value: "heavy", label: "Heavy", icon: <ThreeDropsIcon /> },
] as const;

const spottings = [
  { value: "spotting-noticed", label: "Noticed" },
  { value: "no-spotting-noticed", label: "Not noticed" },
] as const;

const energyTiles = [
  { value: "low", label: "Low", icon: <BatteryIcon level="low" /> },
  { value: "usual", label: "Usual", icon: <BatteryIcon level="usual" /> },
  { value: "high", label: "High", icon: <BatteryIcon level="high" /> },
] as const;

const symptomTiles = [
  { value: "cramps-pain", label: "Cramps or pain", icon: <CrampsIcon /> },
  { value: "headache", label: "Headache", icon: <HeadacheIcon /> },
  { value: "bloating", label: "Bloating", icon: <BloatingIcon /> },
  {
    value: "breast-tenderness",
    label: "Breast tenderness",
    icon: <BreastTendernessIcon />,
  },
] as const;

const intensities = [
  { value: "mild", label: "Mild" },
  { value: "moderate", label: "Moderate" },
  { value: "severe", label: "Severe" },
] as const;

const photos: Readonly<Record<string, string>> = {
  sticky,
  creamy,
  watery,
  "stretchy-egg-white-like": stretchy,
};

const subjectColors: Readonly<Record<Subject, string>> = {
  flow: "text-secondary-foreground group-data-pressed/toggle:bg-secondary",
  symptoms: "text-butter-foreground group-data-pressed/toggle:bg-butter",
  mood: "text-butter-foreground group-data-pressed/toggle:bg-mint [&>svg>circle:first-child]:fill-(--draft-mood-face) [&>svg>circle:first-child]:[fill-opacity:1]",
  energy: "text-muted-foreground group-data-pressed/toggle:bg-lilac",
  discharge: "text-sky-foreground group-data-pressed/toggle:bg-sky",
};

const account = accountWith({
  today: date("2026-12-22"),
  periods: [{ start: date("2026-12-01"), end: date("2026-12-05") }],
});

const labelOf = (
  choices: readonly { readonly value: string; readonly label: string }[],
  value: string | undefined,
) => choices.find((choice) => choice.value === value)?.label;

interface Line {
  readonly answer: string;
  readonly detail?: string | undefined;
}

function linesOf(field: Field, answers: Answers): readonly Line[] {
  switch (field) {
    case "Flow": {
      const flow = labelOf(flows, answers.flow);
      const spotting = labelOf(spottings, answers.spotting);
      return [
        ...(flow ? [{ answer: flow }] : []),
        ...(spotting ? [{ answer: "Spotting", detail: spotting }] : []),
      ];
    }
    case "Symptoms":
      return symptomTiles
        .filter(({ value }) => answers.symptoms?.[value])
        .map(({ value, label }) => ({
          answer: label,
          detail: labelOf(intensities, answers.symptoms?.[value]),
        }));
    case "Mood":
      return joined(moods.filter(({ value }) => answers.mood?.includes(value)));
    case "Energy":
      return joined(energies.filter(({ value }) => value === answers.energy));
    case "Discharge":
      return joined(
        discharges.filter(({ value }) => answers.discharge?.includes(value)),
      );
  }
}

const joined = (chosen: readonly { readonly label: string }[]) =>
  chosen.length > 0
    ? [{ answer: chosen.map(({ label }) => label).join(", ") }]
    : [];

function Summary({
  lines,
  isColumn = false,
}: {
  readonly lines: readonly Line[];
  readonly isColumn?: boolean;
}) {
  return (
    <span
      className={cn(
        "flex flex-col text-md leading-tight",
        isColumn
          ? "gap-1.5 py-2.5 font-bold"
          : "gap-0.5 text-right font-extrabold",
      )}
    >
      {lines.map(({ answer, detail }) => (
        <span key={answer}>
          {answer}
          {detail && (
            <span
              className={cn(
                "text-muted-foreground",
                isColumn ? "font-semibold" : "font-bold",
              )}
            >
              {" "}
              {detail}
            </span>
          )}
        </span>
      ))}
    </span>
  );
}

function Badge({ className }: { readonly className?: string }) {
  return (
    <span
      className={cn(
        "hidden size-5.5 items-center justify-center rounded-full border-2 border-card bg-ring text-card group-data-pressed/toggle:flex",
        className,
      )}
    >
      <CheckIcon className="size-3" strokeWidth="3.6" />
    </span>
  );
}

function LabelCheck() {
  return (
    <CheckIcon
      className="mr-0.5 hidden size-3 align-[-0.05em] text-ring group-data-pressed/toggle:inline"
      strokeWidth="4"
    />
  );
}

function ChoiceTile({
  direction,
  value,
  label,
  detail,
  icon,
  subject,
  isUnsaved,
  onPress,
}: {
  readonly direction: Direction;
  readonly value: string;
  readonly label: string;
  readonly detail?: string | undefined;
  readonly icon: ReactNode;
  readonly subject: Subject;
  readonly isUnsaved: boolean;
  readonly onPress: () => void;
}) {
  return (
    <ToggleGroupItem
      variant="tile"
      value={value}
      className="data-pressed:font-bold"
      onPressedChange={onPress}
    >
      <span
        className={cn(
          "relative flex size-12 shrink-0 items-center justify-center rounded-md bg-card-muted",
          subjectColors[subject],
          direction === "B" &&
            "outline-offset-2 outline-ring group-data-pressed/toggle:outline-[2.5px]",
          isUnsaved && "outline-[2.5px] outline-offset-2 outline-destructive",
        )}
      >
        {icon}
        {isUnsaved ? (
          <RefusedBadge className="absolute -top-2.25 -right-2.25 size-5 text-xs" />
        ) : (
          hasBadge(direction) && <Badge className="absolute -top-2 -right-2" />
        )}
      </span>
      <span>
        {direction === "C" && !isUnsaved && <LabelCheck />}
        {label}
        {isUnsaved && <span className="sr-only">, not saved</span>}
        {detail && (
          <span className="block pt-0.5 text-muted-foreground">{detail}</span>
        )}
      </span>
    </ToggleGroupItem>
  );
}

function PhotoTile({
  direction,
  value,
  label,
  note,
  onPress,
}: {
  readonly direction: Direction;
  readonly value: string;
  readonly label: string;
  readonly note: string;
  readonly onPress: () => void;
}) {
  const isLarge = direction === "B";
  return (
    <ToggleGroupItem
      variant="wide-tile"
      value={value}
      className={cn(
        "relative items-stretch gap-0 rounded-xl bg-card-muted data-pressed:bg-sky data-pressed:font-extrabold",
        isLarge
          ? "flex-col outline-offset-2 outline-ring data-pressed:outline-[2.5px]"
          : direction !== "G" && "narrow:flex-col",
      )}
      onPressedChange={onPress}
    >
      <img
        src={photos[value]}
        alt=""
        className={cn(
          "shrink-0 rounded-xl object-cover",
          isLarge
            ? "aspect-square w-full"
            : direction === "G"
              ? "size-16"
              : "size-21",
        )}
      />
      <span
        className={cn(
          "flex min-w-0 flex-col justify-center gap-0.5 text-sm leading-tight",
          isLarge
            ? "px-3 py-2"
            : direction === "G"
              ? "px-2"
              : "px-2 narrow:py-2",
        )}
      >
        <span>
          {direction === "C" && <LabelCheck />}
          {label}
        </span>
        <span className="text-xs font-semibold text-muted-foreground group-data-pressed/toggle:text-foreground">
          {note}
        </span>
      </span>
      {hasBadge(direction) && (
        <Badge
          className={cn(
            "absolute",
            direction === "G" ? "-top-1.5 -right-1.5" : "top-1.5 left-1.5",
          )}
        />
      )}
    </ToggleGroupItem>
  );
}

const showWhole = (element: HTMLElement | null) => {
  element?.scrollIntoView({ block: "end" });
};

const showCard = (element: HTMLElement | null) => {
  element?.scrollIntoView({ block: "nearest" });
};

const segmentWeight = "[&_[data-pressed]]:font-bold";

function Hint({ children }: { readonly children: ReactNode }) {
  return (
    <p className="text-sm leading-[1.4] text-muted-foreground">{children}</p>
  );
}

function without<Value>(values: readonly Value[], value: Value) {
  return values.filter((other) => other !== value);
}

function Editor({
  field,
  direction,
  answers,
  setAnswers,
  editing,
  setEditing,
  unsaved,
}: {
  readonly field: Field;
  readonly direction: Direction;
  readonly answers: Answers;
  readonly setAnswers: (answers: Answers) => void;
  readonly editing: Symptom | undefined;
  readonly setEditing: (symptom: Symptom | undefined) => void;
  readonly unsaved: string | undefined;
}) {
  const hint = direction !== "G" && linesOf(field, answers).length > 0 && (
    <Hint>To clear an answer, tap it again.</Hint>
  );
  switch (field) {
    case "Flow":
      return (
        <>
          <ToggleGroup
            variant="tile"
            aria-label="Flow"
            value={answers.flow ? [answers.flow] : []}
          >
            {flows.map(({ value, ...tile }) => (
              <ChoiceTile
                key={value}
                direction={direction}
                value={value}
                {...tile}
                subject="flow"
                isUnsaved={unsaved === value}
                onPress={() => {
                  setAnswers({
                    ...answers,
                    flow: answers.flow === value ? undefined : value,
                  });
                }}
              />
            ))}
          </ToggleGroup>
          <div className="flex items-center justify-between gap-2.5 border-t border-border pt-3.5 leading-[1.15] font-extrabold">
            Spotting
            <Segments
              name="Spotting"
              choices={spottings}
              chosen={answers.spotting}
              unsaved={undefined}
              className={cn("w-56.5 text-md narrow:w-52", segmentWeight)}
              onChoose={(spotting) => {
                setAnswers({ ...answers, spotting });
              }}
            />
          </div>
          {hint}
        </>
      );
    case "Symptoms": {
      const symptoms = answers.symptoms ?? {};
      const editingLabel = labelOf(symptomTiles, editing);
      return (
        <>
          <ToggleGroup
            multiple
            variant="tile"
            aria-label="Symptoms"
            value={symptomTiles
              .map(({ value }) => value)
              .filter((value) => symptoms[value])}
          >
            {symptomTiles.map(({ value, ...tile }) => (
              <ChoiceTile
                key={value}
                direction={direction}
                value={value}
                {...tile}
                detail={
                  value === editing
                    ? undefined
                    : labelOf(intensities, symptoms[value])
                }
                subject="symptoms"
                isUnsaved={unsaved === value}
                onPress={() => {
                  setEditing(value);
                  if (!symptoms[value])
                    setAnswers({
                      ...answers,
                      symptoms: { ...symptoms, [value]: "unspecified" },
                    });
                }}
              />
            ))}
          </ToggleGroup>
          {editing && symptoms[editing] && (
            <div className="relative flex flex-col gap-1 border-t border-border pt-1.5">
              {hasBadge(direction) && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 8"
                  className="absolute -top-2 w-4 -translate-x-1/2 fill-ring"
                  style={{
                    left: `${String(
                      (symptomTiles.findIndex(
                        ({ value }) => value === editing,
                      ) +
                        0.5) *
                        25,
                    )}%`,
                  }}
                >
                  <path d="M8 0 16 8H0Z" />
                </svg>
              )}
              <div className="flex items-center justify-between leading-[1.15] font-extrabold">
                {editingLabel}
                <Button
                  variant="link"
                  size="compact"
                  aria-label={`Remove ${editingLabel ?? ""}`}
                  className="-mr-3.5 font-black underline"
                  onClick={() => {
                    setAnswers({
                      ...answers,
                      symptoms: { ...symptoms, [editing]: undefined },
                    });
                    setEditing(undefined);
                  }}
                >
                  Remove
                </Button>
              </div>
              <Segments
                name={`${editingLabel ?? ""}, intensity`}
                choices={intensities}
                chosen={symptoms[editing]}
                unsaved={undefined}
                className={cn("text-md", segmentWeight)}
                onChoose={(value) => {
                  setAnswers({
                    ...answers,
                    symptoms: {
                      ...symptoms,
                      [editing]: value ?? "unspecified",
                    },
                  });
                }}
              />
            </div>
          )}
        </>
      );
    }
    case "Mood": {
      const chosen = answers.mood ?? [];
      return (
        <>
          <ToggleGroup
            multiple
            variant="tile"
            aria-label="Mood"
            className="grid-cols-3"
            value={chosen}
          >
            {moods.map(({ value, ...tile }) => (
              <ChoiceTile
                key={value}
                direction={direction}
                value={value}
                {...tile}
                subject="mood"
                isUnsaved={unsaved === value}
                onPress={() => {
                  setAnswers({
                    ...answers,
                    mood: chosen.includes(value)
                      ? without(chosen, value)
                      : [...chosen, value],
                  });
                }}
              />
            ))}
          </ToggleGroup>
          {hint}
        </>
      );
    }
    case "Energy":
      if (direction === "G")
        return (
          <ToggleGroup
            variant="tile"
            aria-label="Energy"
            className="grid-cols-3"
            value={answers.energy ? [answers.energy] : []}
          >
            {energyTiles.map(({ value, ...tile }) => (
              <ChoiceTile
                key={value}
                direction={direction}
                value={value}
                {...tile}
                subject="energy"
                isUnsaved={unsaved === value}
                onPress={() => {
                  setAnswers({
                    ...answers,
                    energy: answers.energy === value ? undefined : value,
                  });
                }}
              />
            ))}
          </ToggleGroup>
        );
      return (
        <>
          <Segments
            name="Energy"
            choices={energies}
            chosen={answers.energy}
            unsaved={undefined}
            className={cn("text-md", segmentWeight)}
            onChoose={(energy) => {
              setAnswers({ ...answers, energy });
            }}
          />
          {hint}
        </>
      );
    case "Discharge": {
      const chosen = answers.discharge ?? [];
      const seen = chosen.filter((value) =>
        textures.some((texture) => texture.value === value),
      );
      return (
        <>
          <ToggleGroup
            multiple
            variant="wide-tile"
            aria-label="Discharge"
            className="gap-y-2"
            value={chosen}
          >
            {textures.map(({ value, label, note }) => (
              <PhotoTile
                key={value}
                direction={direction}
                value={value}
                label={label}
                note={note}
                onPress={() => {
                  setAnswers({
                    ...answers,
                    discharge: seen.includes(value)
                      ? without(seen, value)
                      : [...seen, value],
                  });
                }}
              />
            ))}
          </ToggleGroup>
          <Segments
            name="Discharge, no texture"
            choices={noTextures}
            chosen={
              noTextures.find(({ value }) => chosen.includes(value))?.value
            }
            unsaved={undefined}
            className={cn("text-md", segmentWeight)}
            onChoose={(value) => {
              setAnswers({ ...answers, discharge: value ? [value] : [] });
            }}
          />
          {hint}
          {(direction === "A" || direction === "B") && (
            <span ref={showWhole} aria-hidden="true" />
          )}
        </>
      );
    }
  }
}

function MessageCard({ message }: { readonly message: Message }) {
  if (message.kind === "slow") return null;
  if (message.kind === "undo")
    return (
      <div
        role="status"
        className="flex min-h-14 items-center justify-between gap-3 rounded-full bg-foreground py-1.5 pr-1.5 pl-5 text-card"
      >
        <p className="font-extrabold">{message.text}</p>
        <Button
          variant="link"
          size="compact"
          className="min-w-11 px-4 font-black text-inverse-accent active:bg-transparent"
        >
          Undo
        </Button>
      </div>
    );
  return (
    <div
      role="alert"
      className="flex min-h-14 items-center gap-3 rounded-2xl bg-card py-1.5 pr-3 pl-3.5 text-card-foreground ring-2 ring-destructive"
    >
      <RefusedBadge className="size-8 text-base" />
      <p className="min-w-0 flex-1 leading-[1.3] font-extrabold">
        {message.text}
      </p>
      <Button size="compact" className="px-5 font-black shadow-none">
        Retry
      </Button>
    </div>
  );
}

function PeriodRow({ period, future }: Pick<DraftDay, "period" | "future">) {
  return (
    <section
      aria-labelledby="draft-period"
      className="flex flex-col rounded-2xl bg-card px-4 py-1.5 text-card-foreground shadow-card"
    >
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h3 id="draft-period" className="font-black">
          Period
        </h3>
        <div className="flex items-center gap-1">
          <p
            className={cn(
              "text-md",
              period ? "font-extrabold" : "font-bold text-muted-foreground",
            )}
          >
            {period?.dates ?? "None recorded"}
          </p>
          {!future && (
            <Button
              variant="link"
              size="compact"
              className="-mr-3.5 font-black underline"
            >
              {period ? "Edit" : "Record period"}
            </Button>
          )}
        </div>
      </div>
      {(future ?? period?.note) && (
        <p className="pb-2 text-sm leading-[1.45] text-muted-foreground">
          {future ?? period?.note}
        </p>
      )}
    </section>
  );
}

export function DraftDayDetail({
  direction,
  day,
  period,
  future,
  answers: logged = {},
  open: opened,
  editing: tapped,
  focusOpen = false,
  unsaved,
  message,
}: DraftDay & { readonly direction: Direction }) {
  const [answers, setAnswers] = useState(logged);
  const [open, setOpen] = useState(opened);
  const [editing, setEditing] = useState(tapped);
  const editor = useRef<HTMLDivElement>(null);
  const card = message && message.kind !== "slow" && (
    <MessageCard message={message} />
  );
  const inHeader = direction === "B" ? card : undefined;
  const editorOf = (field: Field) => (
    <Editor
      field={field}
      direction={direction}
      answers={answers}
      setAnswers={setAnswers}
      editing={editing}
      setEditing={setEditing}
      unsaved={unsaved}
    />
  );
  const toggle = (field: Field | undefined) => {
    setOpen(field);
    setEditing(undefined);
  };
  const focusFirst = () =>
    editor.current?.querySelector<HTMLButtonElement>("button") ?? null;
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
      <Drawer open disablePointerDismissal>
        <DrawerContent
          size="full"
          className={cn(
            "scroll-pt-21",
            hasBadge(direction) && card ? "scroll-pb-32" : "scroll-pb-10",
            direction !== "C" && "pb-[max(1.25rem,var(--inset-bottom))]",
          )}
          {...(focusOpen && { initialFocus: focusFirst })}
        >
          <div className="sticky top-0 z-10 shrink-0 rounded-t-3xl border-b border-border bg-background pt-3.5 pr-4 pb-1 pl-6">
            <div className="flex items-center justify-between gap-3">
              <DrawerTitle>{weekdayDate(date(day), "short")}</DrawerTitle>
              <Button
                variant="secondary"
                size="compact"
                className="px-5 font-black"
              >
                Done
              </Button>
            </div>
            <div role="status" className="mt-0.5 h-5 text-sm font-extrabold">
              {message?.kind === "slow" && <SaveStatus status="saving" />}
            </div>
            {inHeader && (
              <div className="-mr-0 -ml-2 pt-1 pb-2">{inHeader}</div>
            )}
          </div>
          <div className="flex flex-col gap-3 px-5 pt-3 pb-5">
            <PeriodRow
              {...(period && { period })}
              {...(future && { future })}
            />
            {!future && direction === "G" && (
              <>
                {fields.map((field) => (
                  <section
                    key={field}
                    aria-labelledby={`draft-${field}`}
                    ref={field === opened ? showCard : undefined}
                    className="flex scroll-mt-24 flex-col gap-3.5 rounded-2xl bg-card text-card-foreground shadow-card p-4"
                  >
                    <h3
                      id={`draft-${field}`}
                      className="text-xl leading-5.5 font-black"
                    >
                      {field}
                    </h3>
                    <div
                      ref={field === opened ? editor : undefined}
                      className="flex flex-col gap-3.5"
                    >
                      {editorOf(field)}
                    </div>
                  </section>
                ))}
                {fields.some(
                  (field) =>
                    field !== "Symptoms" && linesOf(field, answers).length > 0,
                ) && (
                  <div className="px-4">
                    <Hint>To clear an answer, tap it again.</Hint>
                  </div>
                )}
              </>
            )}
            {!future && (direction === "A" || direction === "B") && (
              <Accordion
                value={open ? [open] : []}
                onValueChange={(value: unknown[]) => {
                  toggle(fields.find((field) => field === value[0]));
                }}
                render={<section aria-label="Log" />}
                className={cn(
                  direction === "A"
                    ? "rounded-2xl bg-card text-card-foreground shadow-card"
                    : "flex flex-col gap-2",
                )}
              >
                {fields.map((field) => {
                  const lines = linesOf(field, answers);
                  return (
                    <AccordionItem
                      key={field}
                      value={field}
                      className={cn(
                        direction === "B" &&
                          "rounded-2xl bg-card text-card-foreground shadow-card not-last:border-b-0",
                      )}
                    >
                      <AccordionTrigger
                        className="font-black aria-expanded:text-xl"
                        aside={
                          <span
                            className={cn(
                              "group-data-open/accordion-item:hidden",
                              direction === "A" && "flex-1",
                            )}
                          >
                            {lines.length === 0 && direction === "B" ? (
                              <span className="text-md font-extrabold text-accent-foreground">
                                Add
                              </span>
                            ) : (
                              <Summary
                                lines={lines}
                                isColumn={direction === "A"}
                              />
                            )}
                          </span>
                        }
                      >
                        {field}
                      </AccordionTrigger>
                      <AccordionContent
                        ref={field === open ? editor : undefined}
                      >
                        {editorOf(field)}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            )}
            {!future && direction === "C" && (
              <section
                aria-label="Log"
                className="rounded-2xl bg-card text-card-foreground shadow-card"
              >
                {fields.map((field) => (
                  <button
                    key={field}
                    type="button"
                    aria-expanded={field === open}
                    className={cn(
                      "flex min-h-13 w-full items-center justify-between gap-3 border-border px-4 py-1.5 text-left not-last:border-b first:rounded-t-2xl last:rounded-b-2xl aria-expanded:bg-accent",
                      linesOf(field, answers).length > 0 || field === open
                        ? "font-black"
                        : "font-bold text-muted-foreground",
                    )}
                    onClick={() => {
                      toggle(field === open ? undefined : field);
                    }}
                  >
                    {field}
                    <Summary lines={linesOf(field, answers)} />
                  </button>
                ))}
              </section>
            )}
          </div>
          {hasBadge(direction) && card && (
            <div className="sticky bottom-[calc(-1*max(1.25rem,var(--inset-bottom)))] z-10 mt-auto -mb-[max(1.25rem,var(--inset-bottom))] border-t border-border bg-background px-5 pt-3 pb-[max(0.75rem,var(--inset-bottom))]">
              {card}
            </div>
          )}
          {direction === "C" && open && (
            <div className="sticky bottom-0 z-10 mt-auto flex flex-col gap-3 rounded-t-3xl bg-card px-5 pt-2 pb-[max(1.25rem,var(--inset-bottom))] text-card-foreground shadow-floating">
              {card}
              <div className="flex min-h-11 items-center justify-between">
                <h3 className="text-xl font-black">{open}</h3>
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label={`Close ${open}`}
                  onClick={() => {
                    toggle(undefined);
                  }}
                >
                  <ChevronDownIcon className="size-5" />
                </Button>
              </div>
              <div ref={editor} className="flex flex-col gap-4">
                {editorOf(open)}
              </div>
            </div>
          )}
        </DrawerContent>
      </Drawer>
    </ShellFrame>
  );
}
