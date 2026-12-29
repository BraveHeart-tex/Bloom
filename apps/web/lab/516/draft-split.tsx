import { useState } from "react";
import { Button } from "#ui/button";
import { Segments } from "../../src/app/day-choices.tsx";
import { SaveActions } from "../../src/app/period-saving.tsx";
import { GapSwatch, QuestionSheet, savingWith } from "./draft-parts.tsx";

type Answer = "still-incomplete" | "complete";

const answers = [
  { value: "still-incomplete", label: "Still incomplete" },
  { value: "complete", label: "Complete" },
] as const;

const doNothing = () => undefined;

export interface Split {
  readonly period: string;
  readonly sides: readonly [string, string];
}

function Side({
  name,
  answer,
  onAnswer,
}: {
  readonly name: string;
  readonly answer: Answer | undefined;
  readonly onAnswer: (answer: Answer | undefined) => void;
}) {
  return (
    <li className="flex flex-col gap-2.5 px-4 pt-3.5 pb-4">
      <div className="flex items-center gap-3">
        <GapSwatch />
        <p className="text-lg font-black">{name}</p>
      </div>
      <Segments
        name={name}
        choices={answers}
        chosen={answer}
        unsaved={undefined}
        className="text-md [&_[data-pressed]]:font-bold"
        onChoose={onAnswer}
      />
    </li>
  );
}

export function SplitSheet({
  split: { period, sides },
  answered = [undefined, undefined],
  hasFailed = false,
}: {
  readonly split: Split;
  readonly answered?: readonly [Answer | undefined, Answer | undefined];
  readonly hasFailed?: boolean;
}) {
  const [first, setFirst] = useState(answered[0]);
  const [second, setSecond] = useState(answered[1]);
  return (
    <QuestionSheet title="Is your history still incomplete?">
      <p className="-mt-3 leading-[1.45] text-muted-foreground">
        This period splits the time you marked as incomplete. Choose Complete
        for a side with no missing period.
      </p>
      <ul className="rounded-xl bg-card-muted">
        <Side name={sides[0]} answer={first} onAnswer={setFirst} />
        <li className="flex min-h-13 items-center gap-3 border-y border-border px-4 py-2">
          <span
            aria-hidden="true"
            className="h-5 w-7.5 shrink-0 rounded-full bg-primary"
          />
          <p className="text-lg font-black">
            {period}
            <span className="block text-xs font-extrabold text-muted-foreground">
              New entry
            </span>
          </p>
        </li>
        <Side name={sides[1]} answer={second} onAnswer={setSecond} />
      </ul>
      {first && second ? (
        <SaveActions
          name="Save period"
          saving={savingWith(
            hasFailed
              ? {
                  title: "Not saved",
                  detail: "Your dates and answers are still chosen. Try again.",
                  canRetry: true,
                }
              : undefined,
          )}
          onCancel={doNothing}
        />
      ) : (
        <div className="flex flex-col gap-2">
          <Button disabled>Save period</Button>
          <Button variant="ghost" className="min-h-12">
            Cancel
          </Button>
        </div>
      )}
    </QuestionSheet>
  );
}

export const fromCalendar: Split = {
  period: "November 10 to 14",
  sides: ["October 7 to November 9", "November 15 to 30"],
};

export const fromToday: Split = {
  period: "Started December 22",
  sides: ["December 6 to 21", "After December 22"],
};
