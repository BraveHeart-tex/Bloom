import type {
  DailyObservation,
  Discharge,
  Symptom,
  SymptomIntensity,
} from "@bloom/domain";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "#ui/button";
import {
  BloatingIcon,
  BreastTendernessIcon,
  CheckIcon,
  CrampsIcon,
  HeadacheIcon,
  HeavyFlowIcon,
  LightFlowIcon,
  MediumFlowIcon,
  NoFlowIcon,
} from "#ui/icons";
import { ToggleGroup } from "#ui/toggle-group";
import type { AnswerKey, DayAutosave, DayLog } from "./day-autosave.ts";
import { unsavedAnswer } from "./day-autosave.ts";
import { type Choice, Segments, Tile } from "./day-choices.tsx";
import {
  DayRows,
  moods,
  noTextures,
  textures,
  unsavedDischarge,
} from "./day-rows.tsx";
import { RefusedBadge } from "./period-saving.tsx";

const flows: readonly (Choice<NonNullable<DailyObservation["flow"]>> & {
  readonly icon: ReactNode;
})[] = [
  { value: "no-flow", label: "None", icon: <NoFlowIcon /> },
  { value: "light", label: "Light", icon: <LightFlowIcon /> },
  { value: "medium", label: "Medium", icon: <MediumFlowIcon /> },
  { value: "heavy", label: "Heavy", icon: <HeavyFlowIcon /> },
];

const spottings: readonly Choice<NonNullable<DailyObservation["spotting"]>>[] =
  [
    { value: "spotting-noticed", label: "Noticed" },
    { value: "no-spotting-noticed", label: "Not noticed" },
  ];

const symptomTiles: readonly (Choice<Symptom> & {
  readonly icon: ReactNode;
})[] = [
  { value: "cramps-pain", label: "Cramps or pain", icon: <CrampsIcon /> },
  { value: "headache", label: "Headache", icon: <HeadacheIcon /> },
  { value: "bloating", label: "Bloating", icon: <BloatingIcon /> },
  {
    value: "breast-tenderness",
    label: "Breast tenderness",
    icon: <BreastTendernessIcon />,
  },
];

const intensities: readonly Choice<SymptomIntensity>[] = [
  { value: "mild", label: "Mild" },
  { value: "moderate", label: "Moderate" },
  { value: "severe", label: "Severe" },
];

const fieldNames = new Map<AnswerKey, string>([
  ["flow", "Flow"],
  ["spotting", "Spotting"],
  ["energy", "Energy"],
]);

function nameOf(key: AnswerKey, log: DayLog) {
  if (key !== "discharge")
    return (
      fieldNames.get(key) ??
      [...symptomTiles, ...moods].find(({ value }) => value === key)?.label
    );
  const [first, ...others] = unsavedDischarge(log);
  const texture = textures.find(({ value }) => value === first);
  return texture && others.length === 0 ? texture.label : "Discharge";
}

export function undoableChangeText({
  key,
  before,
  after,
}: NonNullable<DayLog["change"]>) {
  if (key === "discharge") {
    const current: readonly Discharge[number][] = after.discharge ?? [];
    const replacement = noTextures.find(({ value }) => current.includes(value));
    return replacement && (before.discharge?.length ?? 0) > 1
      ? `Discharge set to ${replacement.label}`
      : undefined;
  }
  const symptom = symptomTiles.find(({ value }) => value === key);
  if (!symptom || after[symptom.value]) return undefined;
  const intensity = before[symptom.value];
  return intensity && intensity !== "unspecified"
    ? `${symptom.label} removed`
    : undefined;
}

const narrowTiles = "@max-[17rem]:grid-cols-2";

export type LoggingField = "flow" | "symptoms" | "mood";

function focusChoices(group: HTMLElement | null) {
  group?.querySelector<HTMLButtonElement>("button")?.focus();
}

export function DayLogging({
  initialField,
  log,
  choose,
  chooseDischarge,
}: {
  readonly initialField?: LoggingField | undefined;
  readonly log: DayLog;
  readonly choose: DayAutosave["choose"];
  readonly chooseDischarge: DayAutosave["chooseDischarge"];
}) {
  const { answers, recorded } = log;
  const unsaved = <Key extends AnswerKey>(key: Key) => unsavedAnswer(log, key);
  return (
    <>
      <Card title="Flow">
        <ToggleGroup
          variant="tile"
          ref={initialField === "flow" ? focusChoices : undefined}
          aria-label="Flow"
          className={narrowTiles}
          value={answers.flow ? [answers.flow] : []}
        >
          {flows.map(({ value, ...tile }) => (
            <Tile
              key={value}
              value={value}
              {...tile}
              subject="flow"
              isUnsaved={unsaved("flow") === value}
              onPressedChange={(isPressed) => {
                choose("flow", isPressed ? value : undefined);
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
            unsaved={unsaved("spotting")}
            className="w-56.5 max-w-full text-md narrow:w-52 @max-[17rem]:w-full @max-[17rem]:text-sm"
            onChoose={(value) => {
              choose("spotting", value);
            }}
          />
        </div>
      </Card>
      <SymptomsCard
        log={log}
        choose={choose}
        groupRef={initialField === "symptoms" ? focusChoices : undefined}
      />
      <DayRows
        log={log}
        choose={choose}
        chooseDischarge={chooseDischarge}
        moodFocus={initialField === "mood" ? focusChoices : undefined}
      />
      {Object.values(recorded).some((answer) => answer !== undefined) && (
        <p className="mx-4 text-sm leading-[1.4] text-muted-foreground">
          Tap a choice again to clear it.
        </p>
      )}
    </>
  );
}

function SymptomsCard({
  log,
  choose,
  groupRef,
}: {
  readonly log: DayLog;
  readonly choose: DayAutosave["choose"];
  readonly groupRef: typeof focusChoices | undefined;
}) {
  const { answers, recorded, failed } = log;
  const [tapped, setTapped] = useState<Symptom>();
  const editedTile = useRef<HTMLButtonElement>(null);
  const editedIndex = symptomTiles.findIndex(
    ({ value }) => value === tapped && answers[value],
  );
  const edited = symptomTiles[editedIndex];
  const isPresenceUnsaved = (symptom: Symptom) =>
    failed.includes(symptom) && !(answers[symptom] && recorded[symptom]);
  const unsavedIntensity = (symptom: Symptom) => {
    if (isPresenceUnsaved(symptom)) return undefined;
    const unsaved = unsavedAnswer(log, symptom);
    return unsaved === "unspecified" ? recorded[symptom] : unsaved;
  };
  return (
    <Card title="Symptoms">
      <ToggleGroup
        multiple
        variant="tile"
        ref={groupRef}
        aria-label="Symptoms"
        className={narrowTiles}
        value={symptomTiles
          .map(({ value }) => value)
          .filter((value) => answers[value])}
      >
        {symptomTiles.map(({ value, ...tile }) => {
          const isEdited = value === edited?.value;
          return (
            <Tile
              key={value}
              value={value}
              {...tile}
              ref={isEdited ? editedTile : undefined}
              detail={
                isEdited
                  ? undefined
                  : intensities.find(
                      (intensity) => intensity.value === answers[value],
                    )?.label
              }
              subject="symptoms"
              isUnsaved={
                isEdited ? isPresenceUnsaved(value) : failed.includes(value)
              }
              onPressedChange={() => {
                setTapped(value);
                if (!answers[value]) choose(value, "unspecified");
              }}
            />
          );
        })}
      </ToggleGroup>
      {edited && (
        <div className="relative flex flex-col gap-1 border-t border-border pt-1.5">
          <svg
            aria-hidden="true"
            viewBox="0 0 16 8"
            className="absolute -top-2 w-4 -translate-x-1/2 fill-ring @max-[17rem]:hidden"
            style={{
              left: `${String(((editedIndex + 0.5) / symptomTiles.length) * 100)}%`,
            }}
          >
            <path d="M8 0 16 8H0Z" />
          </svg>
          <div className="flex items-center justify-between leading-[1.15] font-extrabold">
            {edited.label}
            <Button
              variant="link"
              size="compact"
              aria-label={`Remove ${edited.label}`}
              className="-mr-3.5 font-black underline"
              onClick={() => {
                editedTile.current?.focus();
                setTapped(undefined);
                choose(edited.value, undefined);
              }}
            >
              Remove
            </Button>
          </div>
          <Segments
            name={`${edited.label}, intensity`}
            choices={intensities}
            chosen={answers[edited.value]}
            unsaved={unsavedIntensity(edited.value)}
            className="text-md @max-[17rem]:text-sm"
            onChoose={(value) => {
              choose(edited.value, value ?? "unspecified");
            }}
          />
        </div>
      )}
    </Card>
  );
}

function Card({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="@container flex flex-col gap-3.5 rounded-2xl bg-card p-4 text-card-foreground shadow-card">
      <h3 className="text-xl leading-5.5 font-black">{title}</h3>
      {children}
    </section>
  );
}

const savingShownAfterMs = 1_000;

function SlowSaving() {
  const [isShown, setIsShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsShown(true);
    }, savingShownAfterMs);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return (
    isShown && (
      <span className="flex h-5 items-center gap-1.5 text-muted-foreground">
        <span
          aria-hidden="true"
          className="flex gap-0.75 *:size-1.25 *:rounded-full *:bg-current"
        >
          <span />
          <span className="opacity-60" />
          <span className="opacity-30" />
        </span>
        <span>Saving…</span>
      </span>
    )
  );
}

export function SaveStatus({ status }: Pick<DayLog, "status">) {
  switch (status) {
    case "saving":
      return <SlowSaving />;
    case "saved":
      return <span className="sr-only">Saved</span>;
    case "undone":
      return (
        <span className="flex h-5 items-center gap-1.5 text-mint-foreground">
          <span className="flex size-5 items-center justify-center rounded-full bg-mint">
            <CheckIcon className="size-3.5" strokeWidth="3.2" />
          </span>
          <span>Undone</span>
        </span>
      );
    case "not-saved":
      return (
        <span className="flex h-5 items-center gap-1.5 text-destructive">
          <RefusedBadge className="size-5 text-xs" />
          <span>Not saved</span>
        </span>
      );
    case undefined:
      return null;
  }
}

export function NotSavedAlert({
  log,
  onRetry,
}: {
  readonly log: DayLog;
  readonly onRetry: () => void;
}) {
  const latest = log.failed.at(-1);
  return (
    latest && (
      <div className="sticky bottom-0 z-10 mt-auto">
        <div
          key={latest}
          role="alert"
          className="absolute inset-x-5 bottom-0 flex min-h-17 items-center gap-3 rounded-2xl bg-card py-2.5 pr-3 pl-3.5 text-card-foreground shadow-floating ring-2 ring-destructive"
        >
          <RefusedBadge className="size-8 text-base" />
          <p className="min-w-0 flex-1 leading-[1.3] font-extrabold">
            {nameOf(latest, log)} wasn’t saved
          </p>
          <Button
            size="compact"
            className="px-5 font-black shadow-none"
            onClick={onRetry}
          >
            Retry
          </Button>
        </div>
      </div>
    )
  );
}
