import type {
  DailyObservation,
  Discharge,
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
import type { Mood } from "../../src/app/day-autosave.ts";
import { Segments } from "../../src/app/day-choices.tsx";
import {
  discharges,
  energies,
  moods,
  noTextures,
  textures,
} from "../../src/app/day-rows.tsx";
import { RefusedBadge } from "../../src/app/period-saving.tsx";
import creamy from "./creamy.webp";
import sticky from "./sticky.webp";
import stretchy from "./stretchy.webp";
import watery from "./watery.webp";

export type Field = "Flow" | "Symptoms" | "Mood" | "Energy" | "Discharge";
type Subject = "flow" | "symptoms" | "mood" | "discharge";
type DischargeValue = Discharge[number];

export interface Answers {
  readonly flow?: DailyObservation["flow"] | undefined;
  readonly spotting?: DailyObservation["spotting"] | undefined;
  readonly symptoms?: Partial<
    Record<Symptom, SymptomIntensity | "unspecified" | undefined>
  >;
  readonly mood?: readonly Mood[];
  readonly energy?: DailyObservation["energy"] | undefined;
  readonly discharge?: readonly DischargeValue[];
}

export const fields: readonly Field[] = [
  "Flow",
  "Symptoms",
  "Mood",
  "Energy",
  "Discharge",
];

const flows = [
  { value: "no-flow", label: "None", icon: <NoFlowIcon /> },
  { value: "light", label: "Light", icon: <LightFlowIcon /> },
  { value: "medium", label: "Medium", icon: <MediumFlowIcon /> },
  { value: "heavy", label: "Heavy", icon: <HeavyFlowIcon /> },
] as const;

const spottings = [
  { value: "spotting-noticed", label: "Noticed" },
  { value: "no-spotting-noticed", label: "Not noticed" },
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

export const photos: Readonly<Record<string, string>> = {
  sticky,
  creamy,
  watery,
  "stretchy-egg-white-like": stretchy,
};

const subjectColors: Readonly<Record<Subject, string>> = {
  flow: "text-secondary-foreground group-data-pressed/toggle:bg-secondary",
  symptoms: "text-butter-foreground group-data-pressed/toggle:bg-butter",
  mood: "text-mint-foreground group-data-pressed/toggle:bg-mint",
  discharge: "text-sky-foreground group-data-pressed/toggle:bg-sky",
};

const labelOf = (
  choices: readonly { readonly value: string; readonly label: string }[],
  value: string | undefined,
) => choices.find((choice) => choice.value === value)?.label;

interface Line {
  readonly answer: string;
  readonly detail?: string | undefined;
}

export function linesOf(field: Field, answers: Answers): readonly Line[] {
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
      className={cn(
        "relative items-stretch gap-0 rounded-xl bg-card-muted data-pressed:bg-sky data-pressed:font-extrabold",
        "narrow:flex-col",
      )}
      onPressedChange={onPress}
    >
      <img
        src={photos[value]}
        alt=""
        className={cn("shrink-0 rounded-xl object-cover", "size-21")}
      />
      <span
        className={cn(
          "flex min-w-0 flex-col justify-center gap-0.5 text-sm leading-tight",
          "px-2 narrow:py-2",
        )}
      >
        <span>{label}</span>
        <span className="text-xs font-semibold text-muted-foreground group-data-pressed/toggle:text-foreground">
          {note}
        </span>
      </span>
      <Badge className="absolute top-1.5 left-1.5" />
    </ToggleGroupItem>
  );
}

const segmentWeight = "[&_[data-pressed]]:font-bold";

function Hint({ children }: { readonly children: ReactNode }) {
  return (
    <p className="text-sm leading-[1.4] text-muted-foreground">{children}</p>
  );
}

function without<Value>(values: readonly Value[], value: Value) {
  return values.filter((other) => other !== value);
}

export function Editor({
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
  const hint = linesOf(field, answers).length > 0 && (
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
              className={cn("w-56.5 text-md", segmentWeight)}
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
            <div className="flex flex-col gap-1 border-t border-border pt-1.5">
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
        </>
      );
    }
  }
}

const photoIcon = (value: string) => (
  <img src={photos[value]} alt="" className="size-full object-cover" />
);

export function iconsOf(
  field: Field,
  answers: Answers,
): readonly {
  readonly key: string;
  readonly icon: ReactNode;
  readonly className: string;
}[] {
  switch (field) {
    case "Flow":
      return flows
        .filter(({ value }) => value === answers.flow)
        .map(({ value, icon }) => ({
          key: value,
          icon,
          className: "bg-secondary text-secondary-foreground",
        }));
    case "Symptoms":
      return symptomTiles
        .filter(({ value }) => answers.symptoms?.[value])
        .map(({ value, icon }) => ({
          key: value,
          icon,
          className: "bg-butter text-butter-foreground",
        }));
    case "Mood":
      return moods
        .filter(({ value }) => answers.mood?.includes(value))
        .map(({ value, icon }) => ({
          key: value,
          icon,
          className: "bg-mint text-mint-foreground",
        }));
    case "Energy":
      return [];
    case "Discharge":
      return textures
        .filter(({ value }) => answers.discharge?.includes(value))
        .map(({ value }) => ({
          key: value,
          icon: photoIcon(value),
          className: "",
        }));
  }
}
