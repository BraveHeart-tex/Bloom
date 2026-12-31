import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { SaveActions } from "../../src/app/period-saving.tsx";
import { averageNote } from "./draft-settings.tsx";

const failed = {
  title: "Not saved",
  detail: "Your cycle length is still 28 days. Try again.",
  canRetry: true,
};

export function LengthSheet({
  isOpen,
  onOpenChange,
  hasFailed = false,
  isSet = false,
  children,
}: {
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly hasFailed?: boolean;
  readonly isSet?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <Drawer open={isOpen} onOpenChange={onOpenChange}>
      <DrawerContent className="gap-4.5 px-6 pt-4.5 pb-[max(0.5rem,var(--inset-bottom))]">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3">
            <DrawerTitle>Cycle length</DrawerTitle>
            {isSet && (
              <Button
                variant="link"
                size="compact"
                className="-mr-3.5 font-black underline"
              >
                Clear
              </Button>
            )}
          </div>
          <p className="leading-[1.45] text-muted-foreground">
            From the first day of one period to the first day of the next.
          </p>
        </div>
        {children}
        <p className="text-center text-sm font-bold text-muted-foreground">
          {averageNote}
        </p>
        <SaveActions
          name="Save"
          saving={{
            problem: hasFailed ? failed : undefined,
            attempt: 0,
            clearProblem: () => undefined,
            save: () => Promise.resolve(),
          }}
          onCancel={() => {
            onOpenChange(false);
          }}
        />
      </DrawerContent>
    </Drawer>
  );
}
