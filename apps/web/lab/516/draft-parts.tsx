import { cn } from "cn";
import type { ReactNode } from "react";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import {
  SaveActions,
  type usePeriodSave,
} from "../../src/app/period-saving.tsx";
import type { Stretch } from "./stretches.ts";

const doNothing = () => undefined;

export type Saving = ReturnType<typeof usePeriodSave>;

export const savingWith = (problem?: Saving["problem"]): Saving => ({
  problem,
  attempt: 0,
  clearProblem: doNothing,
  save: () => Promise.resolve(),
});

export const dottedOutline = "border-2 border-dotted border-muted-foreground";

export function GapSwatch() {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-5 w-7.5 shrink-0 items-center justify-center rounded-full text-2xs leading-none font-black text-muted-foreground",
        dottedOutline,
      )}
    >
      ?
    </span>
  );
}

export function QuestionSheet({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <Drawer open disablePointerDismissal>
      <DrawerContent className="gap-5 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))] short:gap-4 short:pt-4">
        <DrawerTitle>{title}</DrawerTitle>
        {children}
      </DrawerContent>
    </Drawer>
  );
}

function Explanation({ children }: { readonly children: ReactNode }) {
  return (
    <p className="-mt-3 leading-[1.45] text-muted-foreground">{children}</p>
  );
}

export function MarkSheet({
  stretch,
  hasFailed = false,
}: {
  readonly stretch: Stretch;
  readonly hasFailed?: boolean;
}) {
  return (
    <QuestionSheet title="Don’t remember the dates?">
      <Explanation>{stretch.ask}</Explanation>
      <SaveActions
        name="Mark as incomplete"
        saving={savingWith(
          hasFailed
            ? {
                title: "Not saved",
                detail: "This time isn’t marked yet. Try again.",
                canRetry: true,
              }
            : undefined,
        )}
        onCancel={doNothing}
      />
    </QuestionSheet>
  );
}

export function RemoveSheet({
  stretch,
  hasFailed = false,
}: {
  readonly stretch: Stretch;
  readonly hasFailed?: boolean;
}) {
  return (
    <QuestionSheet title="Remove this mark?">
      <Explanation>
        Bloom will treat {stretch.name} as complete again.
      </Explanation>
      <SaveActions
        name="Remove mark"
        saving={savingWith(
          hasFailed
            ? {
                title: "Not removed",
                detail: "This time is still marked. Try again.",
                canRetry: true,
              }
            : undefined,
        )}
        onCancel={doNothing}
      />
    </QuestionSheet>
  );
}
