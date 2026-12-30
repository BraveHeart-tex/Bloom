import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import {
  BloatingIcon,
  BreastTendernessIcon,
  CrampsIcon,
  HeadacheIcon,
  HeavyFlowIcon,
  LightFlowIcon,
  MediumFlowIcon,
  NoFlowIcon,
} from "#ui/icons";
import { ToggleGroup } from "#ui/toggle-group";
import { Segments, Tile } from "../../src/app/day-choices.tsx";
import { moods } from "../../src/app/day-rows.tsx";
import { weekdayDate } from "../../src/app/dates.ts";
import { date } from "../fixtures.ts";
import { historyTimeOf } from "../../src/app/history-time.ts";
import { PeriodCard } from "../../src/app/period-card.tsx";
import { recorded, type Stretch, today } from "./stretches.ts";

const doNothing = () => undefined;

const flows = [
  { value: "no-flow", label: "None", icon: <NoFlowIcon /> },
  { value: "light", label: "Light", icon: <LightFlowIcon /> },
  { value: "medium", label: "Medium", icon: <MediumFlowIcon /> },
  { value: "heavy", label: "Heavy", icon: <HeavyFlowIcon /> },
];

const symptoms = [
  { value: "cramps-pain", label: "Cramps or pain", icon: <CrampsIcon /> },
  { value: "headache", label: "Headache", icon: <HeadacheIcon /> },
  { value: "bloating", label: "Bloating", icon: <BloatingIcon /> },
  {
    value: "breast-tenderness",
    label: "Breast tenderness",
    icon: <BreastTendernessIcon />,
  },
];

const spottings = [
  { value: "noticed", label: "Noticed" },
  { value: "not-noticed", label: "Not noticed" },
];

function Card({
  name,
  children,
}: {
  readonly name: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={name}
      className="flex flex-col gap-3.5 rounded-2xl bg-card p-4 text-card-foreground shadow-card"
    >
      <h3 className="text-xl leading-5.5 font-black">{name}</h3>
      {children}
    </section>
  );
}

function Tiles({
  name,
  subject,
  tiles,
}: {
  readonly name: string;
  readonly subject: "flow" | "symptoms" | "mood";
  readonly tiles: readonly {
    readonly value: string;
    readonly label: string;
    readonly icon: ReactNode;
  }[];
}) {
  return (
    <ToggleGroup variant="tile" aria-label={name} value={[]}>
      {tiles.map((tile) => (
        <Tile
          key={tile.value}
          {...tile}
          subject={subject}
          isUnsaved={false}
          onPressedChange={doNothing}
        />
      ))}
    </ToggleGroup>
  );
}

export function DraftDay({
  day,
  marked,
  children,
}: {
  readonly day: string;
  readonly marked?: Stretch;
  readonly children?: ReactNode;
}) {
  const [spotting, setSpotting] = useState<string>();
  return (
    <Drawer open disablePointerDismissal>
      <DrawerContent
        size="full"
        className="pb-[max(1.25rem,var(--inset-bottom))]"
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
          <div className="mt-0.5 h-5" />
        </div>
        <div className="flex flex-col gap-3 px-5 pt-3 pb-5">
          <PeriodCard
            day={date(day)}
            today={today}
            period={undefined}
            time={historyTimeOf(date(day), recorded)}
            isMarked={marked !== undefined}
            onEditPeriod={doNothing}
            onEditMark={doNothing}
          />
          <Card name="Flow">
            <Tiles name="Flow" subject="flow" tiles={flows} />
            <div className="flex items-center justify-between gap-2.5 border-t border-border pt-3.5 leading-[1.15] font-extrabold">
              Spotting
              <Segments
                name="Spotting"
                choices={spottings}
                chosen={spotting}
                unsaved={undefined}
                className="w-56.5 max-w-full text-md narrow:w-52"
                onChoose={setSpotting}
              />
            </div>
          </Card>
          <Card name="Symptoms">
            <Tiles name="Symptoms" subject="symptoms" tiles={symptoms} />
          </Card>
          <Card name="Mood">
            <Tiles name="Mood" subject="mood" tiles={moods} />
          </Card>
        </div>
        {children}
      </DrawerContent>
    </Drawer>
  );
}
