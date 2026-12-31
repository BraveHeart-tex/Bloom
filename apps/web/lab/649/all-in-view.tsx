import { useState } from "react";
import { Button } from "#ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "#ui/drawer";
import { CheckIcon } from "#ui/icons";
import { monthDay } from "../../src/app/dates.ts";
import {
  Below,
  OverToday,
  type Scene,
  type Step,
  stepNumber,
  useQuestion,
} from "./question.tsx";

const names = {
  start: "Last period started",
  period: "Usual period length",
  cycle: "Cycle length",
};

const steps: readonly Step[] = ["start", "period", "cycle"];

export function AllInView(scene: Scene) {
  const [isOpen, setIsOpen] = useState(true);
  const question = useQuestion(scene);
  const saved = {
    start: scene.start && monthDay(scene.start),
    period: "4 days",
    cycle: undefined,
  };
  return (
    <OverToday account={scene.account}>
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent className="gap-3.5 px-6 pt-4.5 pb-[max(0.5rem,var(--inset-bottom))]">
          <div className="flex flex-col gap-1">
            <DrawerTitle>Your cycle</DrawerTitle>
            <DrawerDescription className="leading-[1.45] text-muted-foreground">
              Three questions. Answer the ones you know.
            </DrawerDescription>
          </div>
          <ol className="flex flex-col divide-y divide-border">
            {steps.map((step) => {
              const isDone = stepNumber[step] < stepNumber[scene.step];
              if (step !== scene.step)
                return (
                  <li key={step} className="flex min-h-12 items-center gap-3">
                    <span className="flex size-6 items-center justify-center rounded-full bg-secondary text-sm font-black text-secondary-foreground [&_svg]:size-4">
                      {isDone ? <CheckIcon /> : stepNumber[step]}
                    </span>
                    <span className="flex-1 font-extrabold">{names[step]}</span>
                    {isDone && (
                      <span className="text-md text-muted-foreground">
                        {saved[step]}
                      </span>
                    )}
                  </li>
                );
              return (
                <li key={step} className="flex flex-col gap-3 py-3.5">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-2xl leading-[1.2] font-black">
                      {question.title}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {question.description}
                    </p>
                  </div>
                  {question.control}
                  <Below question={question} />
                  <div className="flex gap-2.5">
                    <Button variant="secondary">Skip</Button>
                    <Button
                      className="flex-1"
                      disabled={!question.canSave}
                      onClick={question.save}
                    >
                      {question.saveName}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
          <Button
            variant="ghost"
            className="min-h-12"
            onClick={() => {
              setIsOpen(false);
            }}
          >
            Close
          </Button>
        </DrawerContent>
      </Drawer>
    </OverToday>
  );
}
