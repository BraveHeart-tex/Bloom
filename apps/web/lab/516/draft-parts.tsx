import { cn } from "cn";
import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import {
  RefusedBadge,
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
      <DrawerContent className="gap-5 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))]">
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
    <QuestionSheet title="Is a period missing?">
      <Explanation>
        {stretch.ask} {stretch.effect}
      </Explanation>
      <SaveActions
        name="Mark as incomplete"
        saving={savingWith(
          hasFailed
            ? {
                title: "Not saved",
                detail: `${stretch.name} isn’t marked yet. Try again.`,
                canRetry: true,
              }
            : undefined,
        )}
        onCancel={doNothing}
      />
    </QuestionSheet>
  );
}

export function RemoveSheet({ stretch }: { readonly stretch: Stretch }) {
  return (
    <QuestionSheet title="Remove this mark?">
      <Explanation>
        {stretch.name} will no longer be incomplete. {stretch.removal}
      </Explanation>
      <SaveActions
        name="Remove mark"
        saving={savingWith()}
        onCancel={doNothing}
      />
    </QuestionSheet>
  );
}

export function StretchRow({
  stretch: { name, shortName },
  isMarked,
  onToggle,
}: {
  readonly stretch: Stretch;
  readonly isMarked: boolean;
  readonly onToggle: () => void;
}) {
  return (
    <div className="flex min-h-14 flex-wrap items-center gap-x-3 py-1">
      {isMarked && <GapSwatch />}
      <div className="flex-1 leading-[1.3]">
        <p className="font-extrabold whitespace-nowrap">{shortName}</p>
        {isMarked && (
          <p className="text-sm font-semibold text-muted-foreground">
            Incomplete
          </p>
        )}
      </div>
      <Button
        variant="link"
        size="compact"
        className="-mr-3.5 font-black underline"
        aria-label={`${isMarked ? "Remove mark" : "Mark incomplete"}, ${name}`}
        onClick={onToggle}
      >
        {isMarked ? "Remove mark" : "Mark incomplete"}
      </Button>
    </div>
  );
}

export function NotMarked({ stretch }: { readonly stretch: Stretch }) {
  return (
    <div
      role="alert"
      className="flex min-h-14 items-center gap-3 rounded-2xl bg-card py-1.5 pr-3 pl-3.5 text-card-foreground ring-2 ring-destructive"
    >
      <RefusedBadge className="size-8 text-base" />
      <div className="min-w-0 flex-1 leading-[1.3]">
        <p className="font-extrabold">Not saved</p>
        <p className="text-sm font-semibold text-muted-foreground">
          {stretch.shortName} isn’t marked yet.
        </p>
      </div>
      <Button size="compact" className="px-5 font-black shadow-none">
        Retry
      </Button>
    </div>
  );
}
