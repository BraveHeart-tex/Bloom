import { cn } from "cn";
import { useState } from "react";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "#ui/drawer";
import {
  Below,
  OverToday,
  type Scene,
  stepNumber,
  useQuestion,
} from "./question.tsx";

export function BloomAsks(scene: Scene) {
  const [isOpen, setIsOpen] = useState(true);
  const question = useQuestion(scene);
  const current = stepNumber[scene.step];
  return (
    <OverToday account={scene.account}>
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent className="gap-4 px-6 pt-1 pb-[max(0.5rem,var(--inset-bottom))]">
          <div className="flex flex-col items-center gap-1 text-center">
            <div className="flex items-center justify-between self-stretch">
              <Button
                variant="link"
                size="compact"
                className="-ml-3.5 font-black underline"
                onClick={() => {
                  setIsOpen(false);
                }}
              >
                Close
              </Button>
              <span
                role="img"
                aria-label={`Question ${String(current)} of 3`}
                className="flex gap-1.5"
              >
                {[1, 2, 3].map((step) => (
                  <span
                    key={step}
                    className={cn(
                      "h-2 rounded-full",
                      step === current ? "w-6 bg-primary" : "w-2",
                      step < current && "bg-primary",
                      step > current && "border-2 border-muted-foreground",
                    )}
                  />
                ))}
              </span>
              <Button
                variant="link"
                size="compact"
                className="-mr-3.5 font-black underline"
              >
                Skip
              </Button>
            </div>
            <span className="rounded-full bg-blush">
              <Companion pose="waving" className="size-24" />
            </span>
            <DrawerTitle>{question.title}</DrawerTitle>
            <DrawerDescription className="leading-[1.45] text-muted-foreground">
              {question.description}
            </DrawerDescription>
          </div>
          {question.control}
          <Below question={question} />
          <Button disabled={!question.canSave} onClick={question.save}>
            {question.saveName}
          </Button>
        </DrawerContent>
      </Drawer>
    </OverToday>
  );
}
