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
import { GapSwatch } from "../../src/app/gap-swatch.tsx";
import type { Stretch } from "./stretches.ts";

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

function PeriodCard({ marked }: { readonly marked: Stretch | undefined }) {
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
          <p className="text-md font-bold text-muted-foreground">
            None recorded
          </p>
          <Button
            variant="link"
            size="compact"
            className="-mr-3.5 shrink-0 font-black underline"
          >
            Record period
          </Button>
        </div>
      </div>
      <div className="mt-1.5 flex min-h-11 flex-wrap items-center gap-x-3 border-t border-border pt-1.5">
        {marked ? (
          <>
            <GapSwatch />
            <div className="flex-1 leading-[1.3]">
              <p className="font-extrabold whitespace-nowrap">
                Incomplete history
              </p>
              <p className="text-sm font-semibold text-muted-foreground">
                {marked.shortName}
              </p>
            </div>
            <Button
              variant="link"
              size="compact"
              className="-mr-3.5 font-black underline"
            >
              Remove mark
            </Button>
          </>
        ) : (
          <Button
            variant="link"
            size="compact"
            className="-ml-3.5 font-black underline"
          >
            Don’t remember the dates?
          </Button>
        )}
      </div>
    </section>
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
          <PeriodCard marked={marked} />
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
