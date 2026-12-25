import type {
  DailyObservation,
  Symptom,
  SymptomIntensity,
} from "@bloom/domain";
import { cn } from "cn";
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
import { ToggleGroup, ToggleGroupItem } from "#ui/toggle-group";
import type { AnswerKey, Answers, DayAutosave } from "./day-autosave.ts";
import { RefusedBadge } from "./period-saving.tsx";

type Log = Exclude<
  ReturnType<DayAutosave["read"]>,
  "storage-failed" | undefined
>;

interface Choice<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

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

const nameOf = (key: AnswerKey) =>
  key === "flow"
    ? "Flow"
    : key === "spotting"
      ? "Spotting"
      : symptomTiles.find(({ value }) => value === key)?.label;

export function DayLogging({
  log: { answers, recorded, failed },
  autosave: { choose },
}: {
  readonly log: Log;
  readonly autosave: DayAutosave;
}) {
  const unsaved = <Key extends AnswerKey>(key: Key): Answers[Key] =>
    failed.includes(key) ? (answers[key] ?? recorded[key]) : undefined;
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
      {Object.values(answers).some((answer) => answer !== undefined) && (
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

const unsavedName = <span className="sr-only">, not saved</span>;

function Tile({
  value,
  label,
  icon,
  subject,
  isUnsaved,
  onPressedChange,
}: Choice<string> & {
  readonly icon: ReactNode;
  readonly subject: "flow" | "symptoms";
  readonly isUnsaved: boolean;
  readonly onPressedChange: (isPressed: boolean) => void;
}) {
  return (
    <ToggleGroupItem
      variant="tile"
      value={value}
      onPressedChange={onPressedChange}
    >
      <span
        className={cn(
          "relative flex size-12 items-center justify-center rounded-md bg-card-muted outline-offset-2 outline-ring group-data-pressed/toggle:outline-[2.5px]",
          subject === "flow"
            ? "text-secondary-foreground group-data-pressed/toggle:bg-secondary"
            : "text-butter-foreground group-data-pressed/toggle:bg-butter",
          isUnsaved && "outline-[2.5px] outline-destructive",
        )}
      >
        {icon}
        {isUnsaved ? (
          <RefusedBadge className="absolute -top-2.25 -right-2.25 size-5 text-xs" />
        ) : (
          <span className="absolute -top-2.25 -right-2.25 hidden size-5 items-center justify-center rounded-full bg-ring text-card group-data-pressed/toggle:flex">
            <CheckIcon className="size-3.5" strokeWidth="3.2" />
          </span>
        )}
      </span>
      <span>
        {label}
        {isUnsaved && unsavedName}
      </span>
    </ToggleGroupItem>
  );
}

function Segments<Value extends string>({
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
  readonly className: string;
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
          onPressedChange={(isPressed) => {
            onChoose(isPressed ? value : undefined);
          }}
        >
          <span
            className={cn(
              "flex h-9 w-full items-center justify-center gap-1 rounded-full px-2 group-data-pressed/toggle:bg-card group-data-pressed/toggle:shadow-control",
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

export function SaveStatus({ status }: Pick<Log, "status">) {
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
      return (
        <span className="flex h-5 items-center gap-1.5 text-mint-foreground">
          <span className="flex size-5 items-center justify-center rounded-full bg-mint">
            <CheckIcon className="size-3.5" strokeWidth="3.2" />
          </span>
          <span>Saved</span>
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
  failed,
  onRetry,
}: Pick<Log, "failed"> & { readonly onRetry: () => void }) {
  const latest = failed.at(-1);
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
            {nameOf(latest)} wasn’t saved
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
