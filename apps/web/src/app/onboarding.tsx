import type { CalendarDate } from "@bloom/domain";
import { type RefObject, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "#ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "#ui/drawer";
import { CloseIcon } from "#ui/icons";
import type { AccountSession } from "../local";
import {
  daysText,
  dayUnit,
  monthDay,
  usualLastDay,
  useToday,
} from "./dates.ts";
import {
  cycleLengthChoice,
  type LengthChoice,
  usualPeriodLengthChoice,
} from "./length-choices.ts";
import { Month } from "./month.tsx";
import { NumberWheel } from "./number-wheel.tsx";
import type { RecordedPeriod } from "./period-date-form.tsx";
import {
  lastDayProblem,
  problemWith,
  SaveActions,
  usePeriodSave,
} from "./period-saving.tsx";

const questions = [
  {
    title: "When did your last period start?",
    description: "Choose its first day.",
  },
  {
    title: "How long does your period usually last?",
    description: usualPeriodLengthChoice.explanation,
  },
  {
    title: "How long is your cycle?",
    description: cycleLengthChoice.explanation,
  },
] as const;

async function rememberClosed(account: AccountSession) {
  let triesLeft = 2;
  while (
    triesLeft > 0 &&
    (await account.closeOnboarding()).kind === "storage-failed"
  )
    triesLeft -= 1;
}

interface QuestionProps {
  readonly account: AccountSession;
  readonly isSavingRef: RefObject<boolean>;
  readonly onDone: () => void;
}

export function Onboarding({
  account,
  finalFocus,
}: {
  readonly account: AccountSession;
  readonly finalFocus: RefObject<HTMLElement | null>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [recorded, setRecorded] = useState<RecordedPeriod>();
  const popup = useRef<HTMLDivElement>(null);
  const isSavingRef = useRef(false);
  useEffect(() => {
    let isLeft = false;
    void account.readOnboarding().then((read) => {
      if (!isLeft && read.kind === "read" && read.value.isDue) setIsOpen(true);
    });
    return () => {
      isLeft = true;
    };
  }, [account]);
  const close = () => {
    if (isSavingRef.current) return;
    setIsOpen(false);
    void rememberClosed(account);
  };
  const goOn = () => {
    if (isSavingRef.current) return;
    if (step === 2) {
      close();
      return;
    }
    flushSync(() => {
      setStep(step === 0 ? 1 : 2);
    });
    popup.current?.focus();
  };
  const question = { account, isSavingRef, onDone: goOn };
  const { title, description } = questions[step];
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(_, change) => {
        if (isSavingRef.current) change.cancel();
        else close();
      }}
    >
      <DrawerContent
        popupRef={popup}
        className="gap-4 px-6 pt-3 pb-[max(0.5rem,var(--inset-bottom))] short:gap-2.5 short:pt-2"
        finalFocus={finalFocus}
      >
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <p className="text-sm font-extrabold text-muted-foreground">
              Question {step + 1} of {questions.length}
            </p>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Close"
              className="-mr-2"
              onClick={close}
            >
              <CloseIcon />
            </Button>
          </div>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription className="leading-[1.45] text-muted-foreground">
            {description}
          </DrawerDescription>
        </div>
        {step === 0 && <StartQuestion {...question} onRecorded={setRecorded} />}
        {step === 1 && (
          <LengthQuestion
            key="period"
            {...question}
            choice={usualPeriodLengthChoice}
            set={account.setUsualPeriodLength}
            recorded={recorded}
            onRecordedChanged={() => {
              setRecorded(undefined);
            }}
          />
        )}
        {step === 2 && (
          <LengthQuestion
            key="cycle"
            {...question}
            choice={cycleLengthChoice}
            set={account.setCycleLength}
          />
        )}
      </DrawerContent>
    </Drawer>
  );
}

function StartQuestion({
  account,
  isSavingRef,
  onDone,
  onRecorded,
}: QuestionProps & {
  readonly onRecorded: (period: RecordedPeriod) => void;
}) {
  const today = useToday(account);
  const [start, setStart] = useState<CalendarDate>();
  const day = start && monthDay(start);
  const saving = usePeriodSave({
    isSavingRef,
    command: async () => {
      const result = await account.recordPeriodStart({ start: start ?? "" });
      if (result.kind === "committed") onRecorded(result.value);
      return result;
    },
    explain: (refusal) => {
      const problem = problemWith(
        refusal,
        { start: start ?? today },
        `${day ?? "No day"} is`,
        account.today(),
      );
      return problem.canRetry
        ? {
            ...problem,
            detail: "Your period is still not recorded. Try again.",
          }
        : problem;
    },
    onSaved: onDone,
  });
  return (
    <>
      <Month
        today={today}
        chosen={start}
        isRefused={saving.problem !== undefined}
        onChoose={(date) => {
          setStart(date);
          saving.clearProblem();
        }}
      />
      <SaveActions
        name={day ? `Save ${day}` : "Save"}
        saving={saving}
        isDisabled={start === undefined}
        cancelName="Skip"
        onCancel={onDone}
      >
        <Unsure>Not sure? Skip it. You can add it later in Calendar.</Unsure>
      </SaveActions>
    </>
  );
}

function LengthQuestion({
  choice: { name, min, max, startsOn },
  set,
  recorded,
  onRecordedChanged,
  account,
  isSavingRef,
  onDone,
}: QuestionProps & {
  readonly choice: LengthChoice;
  readonly set: AccountSession["setCycleLength"];
  readonly recorded?: RecordedPeriod | undefined;
  readonly onRecordedChanged?: () => void;
}) {
  const today = useToday(account);
  const [days, setDays] = useState(startsOn);
  const lastDay = recorded && usualLastDay(recorded.start, days, today);
  const saving = usePeriodSave({
    isSavingRef,
    command: () =>
      recorded && lastDay
        ? account.setUsualPeriodLengthAndEnd({
            id: recorded.id,
            expectedRevision: recorded.revision,
            days,
          })
        : set({ days }),
    explain: (refusal) => {
      if (lastDay) {
        const problem = lastDayProblem(refusal);
        if (!problem.canRetry) onRecordedChanged?.();
        return problem;
      }
      return {
        title: "Not saved",
        detail: `Your ${name.toLowerCase()} is still not set. Try again.`,
        canRetry: true,
      };
    },
    onSaved: onDone,
  });
  return (
    <>
      <NumberWheel
        name={name}
        min={min}
        max={max}
        unit={dayUnit}
        value={days}
        onChange={(chosen) => {
          setDays(chosen);
          saving.clearProblem();
        }}
        isRefused={saving.problem !== undefined}
      />
      {lastDay && <LastDay date={lastDay} />}
      <SaveActions
        name={`Save ${daysText(days)}`}
        saving={saving}
        cancelName="Skip"
        onCancel={onDone}
      >
        <Unsure>Not sure? Skip it. You can set it later in Settings.</Unsure>
      </SaveActions>
    </>
  );
}

function LastDay({ date }: { readonly date: CalendarDate }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-card-muted px-4 py-3">
      <span className="flex flex-col gap-0.5">
        <span className="font-black">Last day</span>
        <span className="text-sm text-muted-foreground">
          Saving adds it to your period
        </span>
      </span>
      <span className="text-lg font-black">{monthDay(date)}</span>
    </div>
  );
}

function Unsure({ children }: { readonly children: string }) {
  return (
    <p className="text-center text-sm leading-[1.4] text-muted-foreground">
      {children}
    </p>
  );
}
