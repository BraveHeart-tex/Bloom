import type {
  DailyObservation,
  Discharge,
  Symptom,
  SymptomIntensity,
} from "@bloom/domain";
import type { ReactNode } from "react";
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
  discharges,
  energies,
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

export function savedChangeText({
  key,
  before,
  after,
}: NonNullable<DayLog["change"]>) {
  const answer = after[key];
  if (String(before[key]) === String(answer)) return undefined;
  const symptom = symptomTiles.find(({ value }) => value === key);
  if (symptom) {
    if (!answer) return `${symptom.label} removed`;
    if (answer === "unspecified")
      return before[key]
        ? `${symptom.label} intensity cleared`
        : `${symptom.label} added`;
    const intensity = intensities.find(({ value }) => value === answer)?.label;
    return intensity && `${symptom.label} set to ${intensity}`;
  }
  const mood = moods.find(({ value }) => value === key);
  if (mood) return `${mood.label} ${answer ? "added" : "removed"}`;
  if (key === "discharge") {
    const current: readonly Discharge[number][] = after.discharge ?? [];
    const previous: readonly Discharge[number][] = before.discharge ?? [];
    if (current.length === 0) return "Discharge cleared";
    if (
      noTextures.some(
        ({ value }) => current.includes(value) || previous.includes(value),
      )
    ) {
      const labels = discharges.filter(({ value }) => current.includes(value));
      return `Discharge set to ${labels.map(({ label }) => label).join(", ")}`;
    }
    const added = textures.filter(
      ({ value }) => current.includes(value) && !previous.includes(value),
    );
    const removed = textures.filter(
      ({ value }) => previous.includes(value) && !current.includes(value),
    );
    return [
      ...added.map(({ label }) => `${label} added`),
      ...removed.map(({ label }) => `${label} removed`),
    ].join(", ");
  }
  const field = fieldNames.get(key);
  if (!field) return undefined;
  const choice = [...flows, ...spottings, ...energies].find(
    ({ value }) => value === answer,
  );
  return choice ? `${field} set to ${choice.label}` : `${field} cleared`;
}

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
  const { answers, recorded, failed } = log;
  const unsaved = <Key extends AnswerKey>(key: Key) => unsavedAnswer(log, key);
  const present = symptomTiles.filter(({ value }) => answers[value]);
  const isPresenceUnsaved = (symptom: Symptom) =>
    failed.includes(symptom) && !(answers[symptom] && recorded[symptom]);
  const unsavedIntensity = (symptom: Symptom) =>
    unsaved(symptom) === "unspecified" ? recorded[symptom] : unsaved(symptom);
  return (
    <>
      <Card title="Flow">
        <ToggleGroup
          variant="tile"
          ref={initialField === "flow" ? focusChoices : undefined}
          aria-label="Flow"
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
        <div className="flex items-center justify-between gap-2.5 border-t border-border pt-3.5 leading-[1.15] font-extrabold">
          Spotting
          <Segments
            name="Spotting"
            choices={spottings}
            chosen={answers.spotting}
            unsaved={unsaved("spotting")}
            className="w-56.5 text-md"
            onChoose={(value) => {
              choose("spotting", value);
            }}
          />
        </div>
      </Card>
      <Card title="Symptoms">
        <ToggleGroup
          multiple
          variant="tile"
          ref={initialField === "symptoms" ? focusChoices : undefined}
          aria-label="Symptoms"
          value={present.map(({ value }) => value)}
        >
          {symptomTiles.map(({ value, ...tile }) => (
            <Tile
              key={value}
              value={value}
              {...tile}
              subject="symptoms"
              isUnsaved={isPresenceUnsaved(value)}
              onPressedChange={(isPressed) => {
                choose(value, isPressed ? "unspecified" : undefined);
              }}
            />
          ))}
        </ToggleGroup>
        {present.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-border pt-3.5">
            {present.map(({ value: symptom, label }) => {
              const intensity = answers[symptom];
              return (
                <div
                  key={symptom}
                  className="flex items-center justify-between gap-2.5 text-sm leading-[1.15] font-extrabold"
                >
                  {label}
                  <Segments
                    name={`${label}, intensity`}
                    choices={intensities}
                    chosen={intensity}
                    unsaved={
                      isPresenceUnsaved(symptom)
                        ? undefined
                        : unsavedIntensity(symptom)
                    }
                    className="w-59.5"
                    onChoose={(value) => {
                      choose(symptom, value ?? "unspecified");
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </Card>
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

function Card({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3.5 rounded-2xl bg-card p-4 text-card-foreground shadow-card">
      <h3 className="text-xl leading-5.5 font-black">{title}</h3>
      {children}
    </section>
  );
}

export function SaveStatus({ status }: Pick<DayLog, "status">) {
  switch (status) {
    case "saving":
      return (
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
      );
    case "saved":
    case "undone":
      return (
        <span className="flex h-5 items-center gap-1.5 text-mint-foreground">
          <span className="flex size-5 items-center justify-center rounded-full bg-mint">
            <CheckIcon className="size-3.5" strokeWidth="3.2" />
          </span>
          <span>{status === "undone" ? "Undone" : "Saved"}</span>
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
