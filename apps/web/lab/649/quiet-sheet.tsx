import { useState } from "react";
import { Button } from "#ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "#ui/drawer";
import { CloseIcon } from "#ui/icons";
import {
  Below,
  OverToday,
  type Scene,
  stepNumber,
  useQuestion,
} from "./question.tsx";

export function QuietSheet(scene: Scene) {
  const [isOpen, setIsOpen] = useState(true);
  const question = useQuestion(scene);
  return (
    <OverToday account={scene.account}>
      <Drawer open={isOpen} onOpenChange={setIsOpen}>
        <DrawerContent className="gap-4 px-6 pt-3 pb-[max(0.5rem,var(--inset-bottom))] short:gap-2.5 short:pt-2">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-muted-foreground">
                Question {stepNumber[scene.step]} of 3
              </p>
              <Button
                variant="secondary"
                size="icon"
                aria-label="Close"
                className="-mr-2"
                onClick={() => {
                  setIsOpen(false);
                }}
              >
                <CloseIcon />
              </Button>
            </div>
            <DrawerTitle>{question.title}</DrawerTitle>
            <DrawerDescription className="leading-[1.45] text-muted-foreground">
              {question.description}
            </DrawerDescription>
          </div>
          {question.control}
          <Below question={question} />
          <div className="flex flex-col gap-2">
            <Button disabled={!question.canSave} onClick={question.save}>
              {question.saveName}
            </Button>
            <Button variant="ghost" className="min-h-12">
              Skip
            </Button>
          </div>
        </DrawerContent>
      </Drawer>
    </OverToday>
  );
}
