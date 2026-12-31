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
import { daysText, dayUnit, monthDay, useToday } from "./dates.ts";
import {
  cycleLengthChoice,
  type LengthChoice,
  usualPeriodLengthChoice,
} from "./length-choices.ts";
import { Month } from "./month.tsx";
import { NumberWheel } from "./number-wheel.tsx";
import { problemWith, SaveActions, usePeriodSave } from "./period-saving.tsx";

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
        {step === 0 && <StartQuestion {...question} />}
        {step === 1 && (
          <LengthQuestion
            key="period"
            {...question}
            choice={usualPeriodLengthChoice}
            set={account.setUsualPeriodLength}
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

function StartQuestion({ account, isSavingRef, onDone }: QuestionProps) {
  const today = useToday(account);
  const [start, setStart] = useState<CalendarDate>();
  const day = start && monthDay(start);
  const saving = usePeriodSave({
    isSavingRef,
    command: () => account.recordPeriodStart({ start: start ?? "" }),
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
        periods={[]}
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
  isSavingRef,
  onDone,
}: QuestionProps & {
  readonly choice: LengthChoice;
  readonly set: AccountSession["setCycleLength"];
}) {
  const [days, setDays] = useState(startsOn);
  const saving = usePeriodSave({
    isSavingRef,
    command: () => set({ days }),
    explain: () => ({
      title: "Not saved",
      detail: `Your ${name.toLowerCase()} is still not set. Try again.`,
      canRetry: true,
    }),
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

function Unsure({ children }: { readonly children: string }) {
  return (
    <p className="text-center text-sm leading-[1.4] text-muted-foreground">
      {children}
    </p>
  );
}
