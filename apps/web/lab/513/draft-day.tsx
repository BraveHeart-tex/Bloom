import type {
  DailyObservation,
  Discharge,
  Symptom,
  SymptomIntensity,
} from "@bloom/domain";
import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { type ReactNode, useRef, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import {
  BloatingIcon,
  BreastTendernessIcon,
  CheckIcon,
  CloseIcon,
  CrampsIcon,
  HeadacheIcon,
  NoFlowIcon,
} from "#ui/icons";
import { ToggleGroup, ToggleGroupItem } from "#ui/toggle-group";
import type { Mood } from "../../src/app/day-autosave.ts";
import { Segments } from "../../src/app/day-choices.tsx";
import { moods, noTextures, textures } from "../../src/app/day-rows.tsx";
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
  | { readonly kind: "undo"; readonly text: string }
  | { readonly kind: "undo-refused" };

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

export const moodFace =
  "[&>svg>circle:first-child]:fill-mood-face [&>svg>circle:first-child]:[fill-opacity:1]";

const subjectColors: Readonly<Record<Subject, string>> = {
  flow: "text-secondary-foreground group-data-pressed/toggle:bg-secondary",
  symptoms: "text-butter-foreground group-data-pressed/toggle:bg-butter",
  mood: `text-butter-foreground group-data-pressed/toggle:bg-mint ${moodFace}`,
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

const hasAnswerToClear = (answers: Answers) =>
  [answers.flow, answers.spotting, answers.energy].some(Boolean) ||
  [answers.mood, answers.discharge].some((chosen) => chosen?.length);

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

function ChoiceTile({
  value,
  label,
  detail,
  icon,
  subject,
  isUnsaved,
  onPress,
}: {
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
          isUnsaved && "outline-[2.5px] outline-offset-2 outline-destructive",
        )}
      >
        {icon}
        {isUnsaved ? (
          <RefusedBadge className="absolute -top-2.25 -right-2.25 size-5 text-xs" />
        ) : (
          <Badge className="absolute -top-2 -right-2" />
        )}
      </span>
      <span>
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
  value,
  label,
  note,
  onPress,
}: {
  readonly value: string;
  readonly label: string;
  readonly note: string;
  readonly onPress: () => void;
}) {
  return (
    <ToggleGroupItem
      variant="wide-tile"
      value={value}
      className="relative items-stretch gap-0 rounded-xl bg-card-muted data-pressed:bg-sky data-pressed:font-extrabold"
      onPressedChange={onPress}
    >
      <img
        src={photos[value]}
        alt=""
        className="size-16 shrink-0 rounded-xl object-cover"
      />
      <span className="flex min-w-0 flex-col justify-center gap-0.5 px-2 text-sm leading-tight">
        {label}
        <span className="text-xs font-semibold text-muted-foreground group-data-pressed/toggle:text-foreground">
          {note}
        </span>
      </span>
      <Badge className="absolute -top-1.5 -right-1.5" />
    </ToggleGroupItem>
  );
}

const showCard = (element: HTMLElement | null) => {
  element?.scrollIntoView({ block: "nearest" });
  [...(element?.querySelectorAll("[data-pressed]") ?? [])]
    .at(-1)
    ?.scrollIntoView({ block: "nearest" });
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
  answers,
  setAnswers,
  editing,
  setEditing,
  unsaved,
}: {
  readonly field: Field;
  readonly answers: Answers;
  readonly setAnswers: (answers: Answers) => void;
  readonly editing: Symptom | undefined;
  readonly setEditing: (symptom: Symptom | undefined) => void;
  readonly unsaved: string | undefined;
}) {
  switch (field) {
    case "Flow":
      return (
        <>
          <ToggleGroup
            variant="tile"
            aria-label="Flow"
            className="@max-[17rem]:grid-cols-2"
            value={answers.flow ? [answers.flow] : []}
          >
            {flows.map(({ value, ...tile }) => (
              <ChoiceTile
                key={value}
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
          <div className="flex items-center justify-between gap-2.5 border-t border-border pt-3.5 leading-[1.15] font-extrabold @max-[17rem]:flex-col @max-[17rem]:items-stretch">
            Spotting
            <Segments
              name="Spotting"
              choices={spottings}
              chosen={answers.spotting}
              unsaved={undefined}
              className={cn(
                "w-56.5 max-w-full text-md narrow:w-52 @max-[17rem]:w-full @max-[17rem]:text-sm",
                segmentWeight,
              )}
              onChoose={(spotting) => {
                setAnswers({ ...answers, spotting });
              }}
            />
          </div>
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
            className="@max-[17rem]:grid-cols-2"
            value={symptomTiles
              .map(({ value }) => value)
              .filter((value) => symptoms[value])}
          >
            {symptomTiles.map(({ value, ...tile }) => (
              <ChoiceTile
                key={value}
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
              <svg
                aria-hidden="true"
                viewBox="0 0 16 8"
                className="absolute -top-2 w-4 -translate-x-1/2 fill-ring @max-[17rem]:hidden"
                style={{
                  left: `${String(
                    (symptomTiles.findIndex(({ value }) => value === editing) +
                      0.5) *
                      25,
                  )}%`,
                }}
              >
                <path d="M8 0 16 8H0Z" />
              </svg>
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
                className={cn("text-md @max-[17rem]:text-sm", segmentWeight)}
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
        </>
      );
    }
    case "Energy":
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
            className="gap-y-2 @max-[17rem]:grid-cols-1"
            value={chosen}
          >
            {textures.map(({ value, label, note }) => (
              <PhotoTile
                key={value}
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
            className={cn("text-md @max-[17rem]:text-sm", segmentWeight)}
            onChoose={(value) => {
              setAnswers({ ...answers, discharge: value ? [value] : [] });
            }}
          />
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
  const isRefused = message.kind === "undo-refused";
  return (
    <div
      role="alert"
      className="flex min-h-14 items-center gap-3 rounded-2xl bg-card py-1.5 pr-3 pl-3.5 text-card-foreground ring-2 ring-destructive"
    >
      <RefusedBadge className="size-8 text-base" />
      <div className="min-w-0 flex-1 leading-[1.3]">
        <p className="font-extrabold">
          {isRefused ? "Not undone" : message.text}
        </p>
        {isRefused && (
          <p className="text-sm font-semibold text-muted-foreground">
            This day changed in another tab.
          </p>
        )}
      </div>
      {isRefused ? (
        <Button aria-label="Close" variant="secondary" size="icon">
          <CloseIcon />
        </Button>
      ) : (
        <Button size="compact" className="px-5 font-black shadow-none">
          Retry
        </Button>
      )}
    </div>
  );
}

function PeriodRow({ period, future }: Pick<DraftDay, "period" | "future">) {
  return (
    <section
      aria-labelledby="draft-period"
      className="flex flex-col rounded-2xl bg-card px-4 py-1.5 text-card-foreground shadow-card"
    >
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
        <h3 id="draft-period" className="font-black">
          Period
        </h3>
        <div className="flex flex-wrap items-center gap-x-1">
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
              className="-mr-3.5 shrink-0 font-black underline"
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
  day,
  period,
  future,
  answers: logged = {},
  open: opened,
  editing: tapped,
  focusOpen = false,
  unsaved,
  message,
}: DraftDay) {
  const [answers, setAnswers] = useState(logged);
  const [editing, setEditing] = useState(tapped);
  const editor = useRef<HTMLDivElement>(null);
  const card = message && message.kind !== "slow" && (
    <MessageCard message={message} />
  );
  const editorOf = (field: Field) => (
    <Editor
      field={field}
      answers={answers}
      setAnswers={setAnswers}
      editing={editing}
      setEditing={setEditing}
      unsaved={unsaved}
    />
  );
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
            card ? "scroll-pb-32" : "scroll-pb-10",
            "pb-[max(1.25rem,var(--inset-bottom))]",
          )}
          {...(focusOpen && { initialFocus: focusFirst })}
        >
          <div className="sticky top-0 z-10 shrink-0 rounded-t-3xl border-b border-border bg-background pt-3.5 pr-4 pb-1 pl-6">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <div className="min-w-min flex-[1_1_min-content]">
                <DrawerTitle>{weekdayDate(date(day), "short")}</DrawerTitle>
              </div>
              <Button
                variant="secondary"
                size="compact"
                className="shrink-0 px-5 font-black"
              >
                Done
              </Button>
            </div>
            <div role="status" className="mt-0.5 h-5 text-sm font-extrabold">
              {message?.kind === "slow" && <SaveStatus status="saving" />}
            </div>
          </div>
          <div className="flex flex-col gap-3 px-5 pt-3 pb-5">
            <PeriodRow
              {...(period && { period })}
              {...(future && { future })}
            />
            {!future && (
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
                      className="@container"
                    >
                      <div className="flex flex-col gap-3.5">
                        {editorOf(field)}
                      </div>
                    </div>
                  </section>
                ))}
                {hasAnswerToClear(answers) && (
                  <div className="px-4">
                    <Hint>To clear an answer, tap it again.</Hint>
                  </div>
                )}
              </>
            )}
          </div>
          {card && (
            <div className="sticky bottom-[calc(-1*max(1.25rem,var(--inset-bottom)))] z-10 mt-auto -mb-[max(1.25rem,var(--inset-bottom))] border-t border-border bg-background px-5 pt-3 pb-[max(0.75rem,var(--inset-bottom))]">
              {card}
            </div>
          )}
        </DrawerContent>
      </Drawer>
    </ShellFrame>
  );
}
