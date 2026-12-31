import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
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
import type { DayLog } from "../../src/app/day-autosave.ts";
import { Card, Segments, Tile } from "../../src/app/day-choices.tsx";
import { DischargeCard, EnergyCard, moods } from "../../src/app/day-rows.tsx";
import { weekdayDate } from "../../src/app/dates.ts";
import { historyTimeOf } from "../../src/app/history-time.ts";
import { PeriodCard } from "../../src/app/period-card.tsx";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";

const doNothing = () => undefined;
const day = date("2026-12-03");
const today = date("2026-12-22");
const period = {
  id: "synthetic-period-1",
  revision: 1,
  start: date("2026-12-01"),
  end: date("2026-12-05"),
};
const account = accountWith({
  today,
  periods: [{ start: period.start, end: period.end }],
});
const nothingLogged: DayLog = {
  recorded: {},
  answers: {},
  failed: [],
  status: undefined,
  change: undefined,
  undoProblem: undefined,
};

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
const severities = [
  { value: "mild", label: "Mild" },
  { value: "moderate", label: "Moderate" },
  { value: "severe", label: "Severe" },
];

export interface NewIcons {
  readonly back: ReactNode;
  readonly leg: ReactNode;
  readonly sensitive: ReactNode;
  readonly swings: ReactNode;
}
type MoodLayout = "three" | "four" | "wide";
type Severities = Readonly<Record<string, string>>;

function SymptomsCard({
  icons,
  logged,
  tapped,
  isShownFirst,
}: {
  readonly icons: NewIcons;
  readonly logged: Severities;
  readonly tapped: string | undefined;
  readonly isShownFirst: boolean;
}) {
  const [answers, setAnswers] = useState(logged);
  const [editedValue, setEdited] = useState(tapped);
  const symptoms = [
    { value: "cramps-pain", label: "Cramps or pain", icon: <CrampsIcon /> },
    { value: "lower-back-pain", label: "Lower back pain", icon: icons.back },
    { value: "leg-pain", label: "Leg pain", icon: icons.leg },
    { value: "headache", label: "Headache", icon: <HeadacheIcon /> },
    { value: "bloating", label: "Bloating", icon: <BloatingIcon /> },
    {
      value: "breast-tenderness",
      label: "Breast tenderness",
      icon: <BreastTendernessIcon />,
    },
  ];
  const edited = symptoms.find(
    ({ value }) => value === editedValue && value in answers,
  );
  return (
    <Card title="Symptoms" ref={isShownFirst ? scrollTo : undefined}>
      <ToggleGroup
        multiple
        variant="tile"
        aria-label="Symptoms"
        className="grid-cols-3"
        value={Object.keys(answers)}
      >
        {symptoms.map(({ value, ...tile }) => (
          <Tile
            key={value}
            value={value}
            {...tile}
            detail={
              value === edited?.value
                ? undefined
                : severities.find((other) => other.value === answers[value])
                    ?.label
            }
            subject="symptoms"
            isUnsaved={false}
            onPressedChange={() => {
              setEdited(value);
              setAnswers({ [value]: "unspecified", ...answers });
            }}
          />
        ))}
      </ToggleGroup>
      {edited && (
        <div className="flex flex-col gap-1 border-t border-border pt-1.5">
          <div className="flex items-center justify-between leading-[1.15] font-extrabold">
            {edited.label}
            <Button
              variant="link"
              size="compact"
              aria-label={`Remove ${edited.label}`}
              className="-mr-3.5 font-black underline"
              onClick={() => {
                setEdited(undefined);
                setAnswers(
                  Object.fromEntries(
                    Object.entries(answers).filter(
                      ([value]) => value !== edited.value,
                    ),
                  ),
                );
              }}
            >
              Remove
            </Button>
          </div>
          <Segments
            name={`${edited.label}, intensity`}
            choices={severities}
            chosen={answers[edited.value]}
            unsaved={undefined}
            className="text-md"
            onChoose={(value) => {
              setAnswers({
                ...answers,
                [edited.value]: value ?? "unspecified",
              });
            }}
          />
        </div>
      )}
    </Card>
  );
}

function MoodCard({
  icons,
  layout,
  logged,
  isShownFirst,
}: {
  readonly icons: NewIcons;
  readonly layout: MoodLayout;
  readonly logged: readonly string[];
  readonly isShownFirst: boolean;
}) {
  const [chosen, setChosen] = useState(logged);
  const tiles = [
    ...moods.filter(
      ({ value }) => !["sensitive", "mood-swings"].includes(value),
    ),
    { value: "sensitive", label: "Sensitive", icon: icons.sensitive },
    { value: "mood-swings", label: "Mood swings", icon: icons.swings },
  ];
  const toggle = (value: string) => {
    setChosen(
      chosen.includes(value)
        ? chosen.filter((other) => other !== value)
        : [...chosen, value],
    );
  };
  return (
    <Card title="Mood" ref={isShownFirst ? scrollTo : undefined}>
      <ToggleGroup
        multiple
        variant={layout === "wide" ? "wide-tile" : "tile"}
        aria-label="Mood"
        className={cn(
          layout === "three" && "grid-cols-3",
          layout === "wide" && "gap-y-2",
        )}
        value={[...chosen]}
      >
        {tiles.map(({ value, label, icon }) =>
          layout === "wide" ? (
            <ToggleGroupItem
              key={value}
              variant="wide-tile"
              value={value}
              className="relative gap-2 rounded-xl bg-card-muted px-2.5 py-1.5 data-pressed:bg-mint"
              onPressedChange={() => {
                toggle(value);
              }}
            >
              {icon}
              <span className="min-w-0 text-sm leading-tight">{label}</span>
              <span className="absolute -top-1.5 -right-1.5 hidden size-5.5 items-center justify-center rounded-full border-2 border-card bg-ring text-card group-data-pressed/toggle:flex">
                <CheckIcon className="size-3" strokeWidth="3.6" />
              </span>
            </ToggleGroupItem>
          ) : (
            <Tile
              key={value}
              value={value}
              label={label}
              icon={icon}
              subject="mood"
              isUnsaved={false}
              onPressedChange={() => {
                toggle(value);
              }}
            />
          ),
        )}
      </ToggleGroup>
    </Card>
  );
}

function scrollTo(card: HTMLElement | null) {
  card?.scrollIntoView({ block: "start" });
}

export function DraftDay({
  icons,
  moodLayout,
  symptoms = {},
  tapped,
  moods: loggedMoods = [],
  startsAt,
}: {
  readonly icons: NewIcons;
  readonly moodLayout: MoodLayout;
  readonly symptoms?: Severities;
  readonly tapped?: string;
  readonly moods?: readonly string[];
  readonly startsAt: "symptoms" | "mood";
}) {
  return (
    <ShellFrame account={account} path={webRoutes.today}>
      <TodayTab account={account} />
      <Drawer open disablePointerDismissal>
        <DrawerContent
          size="full"
          className="scroll-pt-21 scroll-pb-10 pb-[max(1.25rem,var(--inset-bottom))]"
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
              period={period}
              time={historyTimeOf(day, [period])}
              isMarked={false}
              onEditPeriod={doNothing}
              onEditMark={doNothing}
            />
            <Card title="Flow">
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
            </Card>
            <SymptomsCard
              icons={icons}
              logged={symptoms}
              tapped={tapped}
              isShownFirst={startsAt === "symptoms"}
            />
            <MoodCard
              icons={icons}
              layout={moodLayout}
              logged={loggedMoods}
              isShownFirst={startsAt === "mood"}
            />
            <EnergyCard log={nothingLogged} choose={doNothing} />
            <DischargeCard log={nothingLogged} chooseDischarge={doNothing} />
            {loggedMoods.length > 0 && (
              <p className="mx-4 text-sm leading-[1.4] text-muted-foreground">
                To clear an answer, tap it again.
              </p>
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </ShellFrame>
  );
}
