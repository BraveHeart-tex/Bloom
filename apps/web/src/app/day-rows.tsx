import type { DailyObservation, Discharge } from "@bloom/domain";
import type { ReactNode, Ref } from "react";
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
import { Card, type Choice, Segments, Tile } from "./day-choices.tsx";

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

type Logging = Pick<DayAutosave, "choose" | "chooseDischarge"> & {
  readonly log: DayLog;
};

export function MoodCard({
  log,
  choose,
  ref,
}: Omit<Logging, "chooseDischarge"> & {
  readonly ref: Ref<HTMLElement> | undefined;
}) {
  return (
    <Card title="Mood" ref={ref}>
      <ToggleGroup
        multiple
        variant="tile"
        aria-label="Mood"
        className="grid-cols-3"
        value={moods
          .map(({ value }) => value)
          .filter((value) => log.answers[value])}
      >
        {moods.map(({ value, ...tile }) => (
          <Tile
            key={value}
            value={value}
            {...tile}
            subject="mood"
            isUnsaved={log.failed.includes(value)}
            onPressedChange={(isPressed) => {
              choose(value, isPressed || undefined);
            }}
          />
        ))}
      </ToggleGroup>
    </Card>
  );
}

export function EnergyCard({ log, choose }: Omit<Logging, "chooseDischarge">) {
  const { energy } = log.answers;
  return (
    <Card title="Energy">
      <ToggleGroup
        variant="tile"
        aria-label="Energy"
        className="grid-cols-3"
        value={energy ? [energy] : []}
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
    </Card>
  );
}

export function DischargeCard({
  log,
  chooseDischarge,
}: Omit<Logging, "choose">) {
  const discharge: readonly DischargeValue[] = log.answers.discharge ?? [];
  const unsaved = unsavedDischarge(log);
  const chosenNoTexture = noTextures.find(({ value }) =>
    discharge.includes(value),
  )?.value;
  return (
    <Card title="Discharge">
      <ToggleGroup
        multiple
        variant="wide-tile"
        aria-label="Discharge"
        className="@max-[17rem]:grid-cols-1"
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
        unsaved={noTextures.find(({ value }) => unsaved.includes(value))?.value}
        className="text-md @max-[17rem]:text-sm"
        onChoose={(value) => {
          const changed = value ?? chosenNoTexture;
          if (changed) chooseDischarge(changed, value !== undefined);
        }}
      />
    </Card>
  );
}
