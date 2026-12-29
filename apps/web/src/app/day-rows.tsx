import type { DailyObservation, Discharge } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, type Ref, useId } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "#ui/accordion";
import {
  AnxiousIcon,
  BatteryIcon,
  CalmIcon,
  CreamyIcon,
  HappyIcon,
  IrritableIcon,
  NeutralIcon,
  SadIcon,
  StickyIcon,
  StretchyIcon,
  WateryIcon,
} from "#ui/icons";
import { ToggleGroup } from "#ui/toggle-group";
import {
  type DayAutosave,
  type DayLog,
  type Mood,
  unsavedAnswer,
} from "./day-autosave.ts";
import { type Choice, Segments, Tile } from "./day-choices.tsx";

type DischargeValue = Discharge[number];
type NoTexture = "none-noticed" | "not-sure";
type Texture = Exclude<DischargeValue, NoTexture>;

export const moods: readonly (Choice<Mood> & { readonly icon: ReactNode })[] = [
  { value: "happy", label: "Happy", icon: <HappyIcon /> },
  { value: "calm", label: "Calm", icon: <CalmIcon /> },
  { value: "neutral", label: "Neutral", icon: <NeutralIcon /> },
  { value: "irritable", label: "Irritable", icon: <IrritableIcon /> },
  { value: "anxious", label: "Anxious", icon: <AnxiousIcon /> },
  { value: "sad", label: "Sad", icon: <SadIcon /> },
];

const energies: readonly Choice<NonNullable<DailyObservation["energy"]>>[] = [
  { value: "low", label: "Low" },
  { value: "usual", label: "Usual" },
  { value: "high", label: "High" },
];

export const textures: readonly (Choice<Texture> & {
  readonly note: string;
  readonly icon: ReactNode;
})[] = [
  {
    value: "sticky",
    label: "Sticky",
    note: "Like glue",
    icon: <StickyIcon />,
  },
  {
    value: "creamy",
    label: "Creamy",
    note: "Like lotion",
    icon: <CreamyIcon />,
  },
  {
    value: "watery",
    label: "Watery",
    note: "Like water",
    icon: <WateryIcon />,
  },
  {
    value: "stretchy-egg-white-like",
    label: "Stretchy",
    note: "Like egg white",
    icon: <StretchyIcon />,
  },
];

export const noTextures: readonly Choice<NoTexture>[] = [
  { value: "none-noticed", label: "None noticed" },
  { value: "not-sure", label: "Not sure" },
];

const discharges: readonly Choice<DischargeValue>[] = [
  ...textures,
  ...noTextures,
];

export function unsavedDischarge(log: DayLog): readonly DischargeValue[] {
  if (!log.failed.includes("discharge")) return [];
  const chosen: readonly DischargeValue[] = log.answers.discharge ?? [];
  const recorded: readonly DischargeValue[] = log.recorded.discharge ?? [];
  const isReplaced =
    chosen.length > 0 &&
    noTextures.some(
      ({ value }) => chosen.includes(value) || recorded.includes(value),
    );
  return discharges
    .map(({ value }) => value)
    .filter((value) =>
      chosen.includes(value)
        ? !recorded.includes(value)
        : recorded.includes(value) && !isReplaced,
    );
}

export function DayRows({
  log,
  choose,
  chooseDischarge,
  moodFocus,
}: {
  readonly moodFocus?: Ref<HTMLDivElement> | undefined;
  readonly log: DayLog;
  readonly choose: DayAutosave["choose"];
  readonly chooseDischarge: DayAutosave["chooseDischarge"];
}) {
  const { answers, failed } = log;
  const chosenMoods = moods.filter(({ value }) => answers[value]);
  const discharge: readonly DischargeValue[] = answers.discharge ?? [];
  const unsaved = unsavedDischarge(log);
  const chosenNoTexture = noTextures.find(({ value }) =>
    discharge.includes(value),
  )?.value;
  return (
    <Accordion
      defaultValue={moodFocus ? ["Mood"] : []}
      render={<section />}
      className="rounded-2xl bg-card text-card-foreground shadow-card"
    >
      <Row name="Mood" logged={chosenMoods}>
        <ToggleGroup
          multiple
          variant="tile"
          ref={moodFocus}
          aria-label="Mood"
          className="grid-cols-3"
          value={chosenMoods.map(({ value }) => value)}
        >
          {moods.map(({ value, ...tile }) => (
            <Tile
              key={value}
              value={value}
              {...tile}
              subject="mood"
              isUnsaved={failed.includes(value)}
              onPressedChange={(isPressed) => {
                choose(value, isPressed || undefined);
              }}
            />
          ))}
        </ToggleGroup>
      </Row>
      <Row
        name="Energy"
        logged={energies.filter(({ value }) => value === answers.energy)}
      >
        <ToggleGroup
          variant="tile"
          aria-label="Energy"
          className="grid-cols-3"
          value={answers.energy ? [answers.energy] : []}
        >
          {energies.map(({ value, label }) => (
            <Tile
              key={value}
              value={value}
              label={label}
              icon={<BatteryIcon level={value} />}
              subject="energy"
              isUnsaved={unsavedAnswer(log, "energy") === value}
              onPressedChange={(isPressed) => {
                choose("energy", isPressed ? value : undefined);
              }}
            />
          ))}
        </ToggleGroup>
      </Row>
      <Row
        name="Discharge"
        logged={discharges.filter(({ value }) => discharge.includes(value))}
      >
        <ToggleGroup
          multiple
          variant="wide-tile"
          aria-label="Discharge"
          value={discharge}
        >
          {textures.map(({ value, ...tile }) => (
            <Tile
              key={value}
              value={value}
              {...tile}
              subject="discharge"
              isUnsaved={unsaved.includes(value)}
              onPressedChange={(isPressed) => {
                chooseDischarge(value, isPressed);
              }}
            />
          ))}
        </ToggleGroup>
        <Segments
          name="Discharge, no texture"
          choices={noTextures}
          chosen={chosenNoTexture}
          unsaved={
            noTextures.find(({ value }) => unsaved.includes(value))?.value
          }
          className="text-md"
          onChoose={(value) => {
            const changed = value ?? chosenNoTexture;
            if (changed) chooseDischarge(changed, value !== undefined);
          }}
        />
      </Row>
    </Accordion>
  );
}

function Row({
  name,
  logged,
  children,
}: {
  readonly name: string;
  readonly logged: readonly Choice<string>[];
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <AccordionItem value={name}>
      <AccordionTrigger
        aria-describedby={id}
        className="font-black aria-expanded:text-xl"
        aside={
          <p
            id={id}
            className={cn(
              "text-right text-md leading-tight group-data-open/accordion-item:hidden",
              logged.length > 0
                ? "font-extrabold"
                : "font-bold text-muted-foreground",
            )}
          >
            {logged.map(({ label }) => label).join(", ") || "Not logged"}
          </p>
        }
      >
        {name}
      </AccordionTrigger>
      <AccordionContent>{children}</AccordionContent>
    </AccordionItem>
  );
}
