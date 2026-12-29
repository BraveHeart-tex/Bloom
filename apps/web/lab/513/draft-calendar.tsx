import { webRoutes } from "@bloom/contracts/web-routes";
import { calendarMonth } from "@bloom/domain";
import type { CalendarDate, Period } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import {
  ChevronDownIcon,
  ChevronIcon,
  LoggedIcon,
  SpottingIcon,
} from "#ui/icons";
import { dateRange, monthDay, weekdayDate } from "../../src/app/dates.ts";
import { SaveStatus } from "../../src/app/day-logging.tsx";
import {
  Band,
  dayText,
  Disc,
  isInPeriod,
  MonthName,
  MonthTurns,
  recordedDays,
  WeekdayLetters,
} from "../../src/app/month.tsx";
import { RefusedBadge } from "../../src/app/period-saving.tsx";
import { accountWith, date } from "../fixtures.ts";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import {
  type Answers,
  Editor,
  type Field,
  fields,
  iconsOf,
  linesOf,
} from "./editor.tsx";

type Layout = "list" | "grid" | "week";

type Message =
  | { readonly kind: "slow" }
  | { readonly kind: "failed"; readonly text: string }
  | { readonly kind: "undo"; readonly text: string };

interface SheetState {
  readonly open?: Field;
  readonly editing?: "headache";
  readonly unsaved?: string;
  readonly message?: Message;
}

const today = date("2026-12-22");
const periods: readonly Period[] = [
  { start: date("2026-12-01"), end: date("2026-12-05") },
];
const account = accountWith({ today, periods });

const loggedDays: Readonly<Record<string, Answers>> = {
  "2026-12-02": { flow: "heavy", symptoms: { "cramps-pain": "severe" } },
  "2026-12-03": {
    flow: "medium",
    symptoms: { "cramps-pain": "moderate", headache: "unspecified" },
    mood: ["calm", "sad"],
    discharge: ["creamy"],
  },
  "2026-12-04": {
    flow: "light",
    spotting: "no-spotting-noticed",
    symptoms: {
      "cramps-pain": "moderate",
      headache: "mild",
      "breast-tenderness": "severe",
    },
    mood: ["happy", "calm"],
    energy: "low",
    discharge: ["watery", "stretchy-egg-white-like"],
  },
  "2026-12-15": { spotting: "spotting-noticed", energy: "usual" },
  "2026-12-18": { discharge: ["stretchy-egg-white-like"], mood: ["happy"] },
};

const doNothing = () => undefined;

function DayButton({
  day,
  index,
  days,
  column,
  answers,
  isChosen,
  onChoose,
}: {
  readonly day: CalendarDate;
  readonly index: number;
  readonly days: readonly CalendarDate[];
  readonly column: number;
  readonly answers: Answers;
  readonly isChosen: boolean;
  readonly onChoose: () => void;
}) {
  const recorded = recordedDays(days, periods);
  const isRecorded = recorded[index] === true;
  const isToday = day === today;
  const hasSpotting = answers.spotting === "spotting-noticed";
  const hasOther = fields.some((field) =>
    linesOf(field, answers).some(({ detail }) => detail !== "Noticed"),
  );
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      className={cn(
        "relative flex h-12 w-full flex-col items-center text-lg font-extrabold focus-visible:z-10",
        (isRecorded || isToday) && "font-black text-primary-foreground",
      )}
      onClick={onChoose}
    >
      <Band
        days={recorded}
        index={index}
        column={column}
        className="inset-y-auto top-0 h-8 bg-primary"
      />
      {isToday && <Disc className="top-0 size-8 bg-foreground" />}
      {isChosen && (
        <span
          aria-hidden="true"
          className="absolute -inset-y-1 inset-x-0.5 z-1 rounded-md outline-[2.5px] outline-foreground"
        />
      )}
      <span aria-hidden="true" className="relative flex h-8 items-center">
        {Number(day.slice(-2))}
      </span>
      <span className="sr-only">
        {dayText(day, isToday, isRecorded)}
        {hasSpotting && ", spotting"}
        {hasOther && ", logged"}
      </span>
      <span
        aria-hidden="true"
        className="relative mt-0.5 flex h-3.5 items-center justify-center gap-0.75"
      >
        {hasSpotting && <SpottingIcon />}
        {hasOther && <LoggedIcon />}
      </span>
    </button>
  );
}

function MonthCard({
  chosen,
  logs,
  isFolded,
  onChoose,
  onFold,
}: {
  readonly chosen: CalendarDate;
  readonly logs: Readonly<Record<string, Answers>>;
  readonly isFolded: boolean;
  readonly onChoose: (day: CalendarDate) => void;
  readonly onFold?: () => void;
}) {
  const { days, blanks } = calendarMonth(today);
  const rowOf = (index: number) => Math.floor((blanks + index) / 7);
  const chosenRow = rowOf(days.indexOf(chosen));
  const first = days.findIndex(
    (_, index) => !isFolded || rowOf(index) === chosenRow,
  );
  return (
    <>
      <div className="-mr-2 -mb-1 flex min-h-14 flex-wrap items-center gap-2.5 self-stretch">
        <h1 id="draft-month" className="flex-auto narrow:text-4xl">
          <MonthName shown={today} yearClassName="font-extrabold" />
        </h1>
        <div className="ml-auto flex gap-2.5">
          <MonthTurns
            shown={today}
            onTurn={doNothing}
            className="bg-card text-card-foreground shadow-control"
          />
        </div>
      </div>
      <div className="-mx-2.5 flex flex-col gap-2 self-stretch rounded-3xl bg-card px-[clamp(0px,(100%+1.25rem-308px)/2,0.625rem)] pt-3.5 pb-2 text-card-foreground shadow-card">
        <WeekdayLetters />
        <ol
          className="grid grid-cols-7 gap-y-3.5 pt-1 pb-2"
          aria-labelledby="draft-month"
        >
          {days.map((day, index) =>
            isFolded && rowOf(index) !== chosenRow ? null : (
              <li
                key={day}
                style={
                  index === first
                    ? { gridColumnStart: ((blanks + index) % 7) + 1 }
                    : undefined
                }
              >
                <DayButton
                  day={day}
                  index={index}
                  days={days}
                  column={(blanks + index) % 7}
                  answers={logs[day] ?? {}}
                  isChosen={day === chosen}
                  onChoose={() => {
                    onChoose(day);
                  }}
                />
              </li>
            ),
          )}
        </ol>
        {onFold && (
          <Button
            variant="link"
            size="compact"
            aria-expanded={!isFolded}
            className="-mt-2 gap-1.5 self-center font-black"
            onClick={onFold}
          >
            {isFolded ? "Show month" : "Show week"}
            <ChevronDownIcon
              className={cn("size-4.5", !isFolded && "rotate-180")}
            />
          </Button>
        )}
      </div>
    </>
  );
}

function PeriodLine({ day }: { readonly day: CalendarDate }) {
  const period = periods.find((recorded) => isInPeriod(day, recorded));
  return (
    <div className="flex min-h-11 items-center justify-between gap-2 px-4">
      <h3 className="font-black">Period</h3>
      <div className="flex items-center gap-1">
        <p
          className={cn(
            "text-md",
            period ? "font-extrabold" : "font-bold text-muted-foreground",
          )}
        >
          {period?.end
            ? dateRange(period.start, period.end, "short")
            : "None recorded"}
        </p>
        {day <= today && (
          <Button
            variant="link"
            size="compact"
            className="-mr-3.5 font-black underline"
          >
            {period ? "Edit" : "Record period"}
          </Button>
        )}
      </div>
    </div>
  );
}

function Answer({
  field,
  answers,
  isStacked = false,
}: {
  readonly field: Field;
  readonly answers: Answers;
  readonly isStacked?: boolean;
}) {
  return (
    <span
      className={cn(
        "flex flex-col gap-0.5 text-md leading-tight font-extrabold",
        !isStacked && "text-right",
      )}
    >
      {linesOf(field, answers).map(({ answer, detail }) => (
        <span key={answer}>
          {answer}
          {detail && (
            <span className="font-bold text-muted-foreground"> {detail}</span>
          )}
        </span>
      ))}
    </span>
  );
}

function Icons({
  field,
  answers,
}: {
  readonly field: Field;
  readonly answers: Answers;
}) {
  const icons = iconsOf(field, answers);
  return (
    icons.length > 0 && (
      <span aria-hidden="true" className="flex gap-1.5">
        {icons.map(({ key, icon, className }) => (
          <span
            key={key}
            className={cn(
              "flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-sm [&_svg]:size-6.5",
              className,
            )}
          >
            {icon}
          </span>
        ))}
      </span>
    )
  );
}

function SymptomLines({ answers }: { readonly answers: Answers }) {
  const icons = iconsOf("Symptoms", answers);
  return (
    <span className="flex flex-col items-end gap-1.5">
      {linesOf("Symptoms", answers).map(({ answer, detail }, index) => (
        <span
          key={answer}
          className="flex items-center gap-3 text-md leading-tight font-extrabold"
        >
          <span className="text-right">
            {answer}
            {detail && (
              <span className="font-bold text-muted-foreground"> {detail}</span>
            )}
          </span>
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-butter text-butter-foreground [&_svg]:size-6.5"
          >
            {icons[index]?.icon}
          </span>
        </span>
      ))}
    </span>
  );
}

function Rows({
  answers,
  hasIcons,
  onOpen,
}: {
  readonly answers: Answers;
  readonly hasIcons: boolean;
  readonly onOpen: (field: Field) => void;
}) {
  return fields.map((field) => (
    <button
      key={field}
      type="button"
      className={cn(
        "flex w-full items-center gap-3 border-t border-border px-4 py-1.5 text-left active:bg-accent",
        hasIcons ? "min-h-13" : "min-h-11",
      )}
      onClick={() => {
        onOpen(field);
      }}
    >
      <span
        className={
          linesOf(field, answers).length > 0
            ? "font-black"
            : "font-bold text-muted-foreground"
        }
      >
        {field}
      </span>
      <span className="ml-auto flex items-center gap-3">
        {hasIcons && field === "Symptoms" ? (
          <SymptomLines answers={answers} />
        ) : (
          <>
            <Answer field={field} answers={answers} />
            {hasIcons && <Icons field={field} answers={answers} />}
          </>
        )}
      </span>
      <span className="-mr-1 shrink-0 text-muted-foreground [&_svg]:size-4.5">
        <ChevronIcon />
      </span>
    </button>
  ));
}

const cells: readonly { readonly field: Field; readonly className: string }[] =
  [
    { field: "Flow", className: "border-r" },
    { field: "Mood", className: "" },
    { field: "Symptoms", className: "col-span-2" },
    { field: "Energy", className: "border-r" },
    { field: "Discharge", className: "" },
  ];

function Cells({
  answers,
  onOpen,
}: {
  readonly answers: Answers;
  readonly onOpen: (field: Field) => void;
}) {
  return (
    <div className="grid grid-cols-2">
      {cells.map(({ field, className }) => {
        const isLogged = linesOf(field, answers).length > 0;
        return (
          <button
            key={field}
            type="button"
            className={cn(
              "flex min-h-15 flex-col gap-1.5 border-t border-border px-4 py-2.5 text-left active:bg-accent",
              !isLogged && "justify-center",
              className,
            )}
            onClick={() => {
              onOpen(field);
            }}
          >
            <span
              className={
                isLogged
                  ? "text-sm leading-tight font-bold text-muted-foreground"
                  : "font-bold text-muted-foreground"
              }
            >
              {field}
            </span>
            {isLogged && (
              <span className="flex flex-col gap-1.5">
                <Icons field={field} answers={answers} />
                <Answer field={field} answers={answers} isStacked />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function DayRecord({
  day,
  answers,
  layout,
  onOpen,
}: {
  readonly day: CalendarDate;
  readonly answers: Answers;
  readonly layout: Layout;
  readonly onOpen: (field: Field) => void;
}) {
  return (
    <section
      aria-labelledby="draft-day"
      className="-mx-2.5 self-stretch overflow-hidden rounded-2xl bg-card pt-3 text-card-foreground shadow-card"
    >
      <h2
        id="draft-day"
        aria-live="polite"
        className="px-4 text-2xl font-black"
      >
        {weekdayDate(day)}
      </h2>
      <PeriodLine day={day} />
      {day > today ? (
        <p className="px-4 pb-4 text-sm leading-[1.45] text-muted-foreground">
          You can log this day or record a period from {monthDay(day)}.
        </p>
      ) : layout === "grid" ? (
        <Cells answers={answers} onOpen={onOpen} />
      ) : (
        <Rows answers={answers} hasIcons={layout === "week"} onOpen={onOpen} />
      )}
    </section>
  );
}

function MessageCard({ message }: { readonly message: Message }) {
  if (message.kind === "slow") return null;
  const isFailed = message.kind === "failed";
  return (
    <div
      role={isFailed ? "alert" : "status"}
      className={cn(
        "flex min-h-14 items-center gap-3 rounded-2xl py-1.5 pr-3 pl-3.5",
        isFailed
          ? "bg-card-muted ring-2 ring-destructive"
          : "bg-foreground text-card",
      )}
    >
      {isFailed && <RefusedBadge className="size-8 text-base" />}
      <p className="min-w-0 flex-1 leading-[1.3] font-extrabold">
        {message.text}
      </p>
      {isFailed ? (
        <Button size="compact" className="px-5 font-black shadow-none">
          Retry
        </Button>
      ) : (
        <Button
          variant="link"
          size="compact"
          className="min-w-11 px-3 font-black text-inverse-accent active:bg-transparent"
        >
          Undo
        </Button>
      )}
    </div>
  );
}

function FieldSheet({
  day,
  answers,
  setAnswers,
  open,
  setOpen,
  state,
}: {
  readonly day: CalendarDate;
  readonly answers: Answers;
  readonly setAnswers: (answers: Answers) => void;
  readonly open: Field | undefined;
  readonly setOpen: (field: Field | undefined) => void;
  readonly state: SheetState;
}) {
  const [editing, setEditing] = useState<
    Parameters<typeof Editor>[0]["editing"]
  >(state.editing);
  const [last, setLast] = useState(open);
  const show = (field: Field) => {
    setEditing(undefined);
    setOpen(field);
  };
  if (open && open !== last) setLast(open);
  const field = open ?? last;
  return (
    <Drawer
      open={open !== undefined}
      onOpenChange={(isOpen) => {
        if (!isOpen) setOpen(undefined);
      }}
    >
      <DrawerContent className="gap-4 px-5 pt-3 pb-[max(0.75rem,var(--inset-bottom))]">
        {field && (
          <>
            {state.message && state.message.kind !== "slow" && (
              <MessageCard message={state.message} />
            )}
            <div className="flex items-center justify-between gap-3 pl-1">
              <div>
                <DrawerTitle>{field}</DrawerTitle>
                <div className="flex h-5 items-center gap-3 text-sm font-bold text-muted-foreground">
                  {weekdayDate(day, "short")}
                  <span role="status" className="font-extrabold">
                    {state.message?.kind === "slow" && (
                      <SaveStatus status="saving" />
                    )}
                  </span>
                </div>
              </div>
              <Button
                variant="secondary"
                size="compact"
                className="px-5 font-black"
                onClick={() => {
                  setOpen(undefined);
                }}
              >
                Done
              </Button>
            </div>
            <Editor
              field={field}
              answers={answers}
              setAnswers={setAnswers}
              editing={editing}
              setEditing={setEditing}
              unsaved={state.unsaved}
            />
            <nav
              aria-label="Fields"
              className="-mx-2 mt-1 flex gap-0.5 border-t border-border pt-2"
            >
              {fields.map((other) => (
                <button
                  key={other}
                  type="button"
                  aria-current={other === field ? "true" : undefined}
                  className="flex min-h-12 flex-auto flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-xs font-bold text-muted-foreground aria-[current]:bg-accent aria-[current]:font-black aria-[current]:text-accent-foreground"
                  onClick={() => {
                    show(other);
                  }}
                >
                  {other}
                  <span className="flex h-2 items-center [&_svg]:size-2">
                    {linesOf(other, answers).length > 0 && (
                      <>
                        <LoggedIcon />
                        <span className="sr-only">, logged</span>
                      </>
                    )}
                  </span>
                </button>
              ))}
            </nav>
          </>
        )}
      </DrawerContent>
    </Drawer>
  );
}

export function DraftCalendar({
  layout,
  day: opened,
  answers: replaced,
  tab = "calendar",
  ...state
}: SheetState & {
  readonly layout: Layout;
  readonly day: string;
  readonly answers?: Answers;
  readonly tab?: "calendar" | "today";
}) {
  const [day, setDay] = useState(date(opened));
  const [logs, setLogs] = useState({
    ...loggedDays,
    ...(replaced && { [opened]: replaced }),
  });
  const [open, setOpen] = useState(state.open);
  const [isFolded, setIsFolded] = useState(layout === "week");
  const answers = logs[day] ?? {};
  const sheet: ReactNode = (
    <FieldSheet
      day={day}
      answers={answers}
      setAnswers={(next) => {
        setLogs({ ...logs, [day]: next });
      }}
      open={open}
      setOpen={setOpen}
      state={state}
    />
  );
  if (tab === "today")
    return (
      <ShellFrame account={account} path={webRoutes.today}>
        <TodayTab account={account} />
        {sheet}
      </ShellFrame>
    );
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <MonthCard
        chosen={day}
        logs={logs}
        isFolded={isFolded}
        onChoose={(chosen) => {
          setDay(chosen);
          if (layout === "week") setIsFolded(true);
        }}
        {...(layout === "week" && {
          onFold: () => {
            setIsFolded(!isFolded);
          },
        })}
      />
      <DayRecord day={day} answers={answers} layout={layout} onOpen={setOpen} />
      {sheet}
    </ShellFrame>
  );
}
