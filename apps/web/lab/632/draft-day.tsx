import type { CalendarDate } from "@bloom/domain";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import {
  HeavyFlowIcon,
  LightFlowIcon,
  MediumFlowIcon,
  NoFlowIcon,
} from "#ui/icons";
import { ToggleGroup } from "#ui/toggle-group";
import { weekdayDate } from "../../src/app/dates.ts";
import { Segments, Tile } from "../../src/app/day-choices.tsx";
import { PeriodCard } from "../../src/app/period-card.tsx";
import { PossibleSpottingIcon } from "./marks.tsx";

const doNothing = () => undefined;

const flows = [
  { value: "no-flow", label: "None", icon: <NoFlowIcon /> },
  { value: "light", label: "Light", icon: <LightFlowIcon /> },
  { value: "medium", label: "Medium", icon: <MediumFlowIcon /> },
  { value: "heavy", label: "Heavy", icon: <HeavyFlowIcon /> },
];

const spottings = [
  { value: "noticed", label: "Noticed" },
  { value: "not-noticed", label: "Not noticed" },
];

export function DraftDay({
  day,
  today,
  reason,
}: {
  readonly day: CalendarDate;
  readonly today: CalendarDate;
  readonly reason: string;
}) {
  return (
    <Drawer open disablePointerDismissal>
      <DrawerContent
        size="full"
        className="pb-[max(1.25rem,var(--inset-bottom))]"
      >
        <div className="sticky top-0 z-10 shrink-0 rounded-t-3xl border-b border-border bg-background pt-3.5 pr-4 pb-1 pl-6">
          <div className="flex items-center justify-between gap-3">
            <DrawerTitle>{weekdayDate(day, "short")}</DrawerTitle>
            <Button
              variant="secondary"
              size="compact"
              className="px-5 font-black"
            >
              Done
            </Button>
          </div>
          <div className="mt-0.5 h-5" />
        </div>
        <div className="flex flex-col gap-3 px-5 pt-3 pb-5">
          <PeriodCard
            day={day}
            today={today}
            period={undefined}
            time={undefined}
            isMarked={false}
            onEditPeriod={doNothing}
            onEditMark={doNothing}
          />
          <div className="flex items-center gap-2.5 px-4 py-1">
            <PossibleSpottingIcon />
            <div className="text-sm leading-[1.45] text-muted-foreground">
              <p className="font-extrabold">Spotting possible</p>
              <p>{reason}</p>
            </div>
          </div>
          {day <= today && <FlowCard />}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function FlowCard() {
  return (
    <section
      aria-label="Flow"
      className="flex flex-col gap-3.5 rounded-2xl bg-card p-4 text-card-foreground shadow-card"
    >
      <h3 className="text-xl leading-5.5 font-black">Flow</h3>
      <ToggleGroup variant="tile" aria-label="Flow" value={[]}>
        {flows.map((flow) => (
          <Tile
            key={flow.value}
            {...flow}
            subject="flow"
            isUnsaved={false}
            onPressedChange={doNothing}
          />
        ))}
      </ToggleGroup>
      <div className="flex items-center justify-between gap-2.5 border-t border-border pt-3.5 leading-[1.15] font-extrabold">
        Spotting
        <Segments
          name="Spotting"
          choices={spottings}
          chosen={undefined}
          unsaved={undefined}
          className="w-56.5 max-w-full text-md narrow:w-52"
          onChoose={doNothing}
        />
      </div>
    </section>
  );
}
