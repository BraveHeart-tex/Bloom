import { webRoutes } from "@bloom/contracts/web-routes";
import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { SaveActions } from "../../src/app/period-saving.tsx";
import type { AccountSession } from "../../src/local";
import { ShellFrame } from "../shell-frame.tsx";
import { TodayTab } from "../tabs.tsx";
import { beforeRecording } from "./story.ts";

const doNothing = () => undefined;

export type Problem = Parameters<typeof SaveActions>[0]["saving"]["problem"];

export const tooFarProblem: Problem = {
  title: "January 15 is more than 14 days away",
  detail: "Nothing was saved. Choose January 14 or an earlier day.",
};

export function OnToday({
  account = beforeRecording,
  children,
}: {
  readonly account?: AccountSession;
  readonly children: ReactNode;
}) {
  return (
    <>
      <ShellFrame account={account} path={webRoutes.today}>
        <TodayTab account={account} />
      </ShellFrame>
      {children}
    </>
  );
}

export function Sheet({
  title,
  line,
  children,
}: {
  readonly title: string;
  readonly line?: string;
  readonly children: ReactNode;
}) {
  return (
    <Drawer open>
      <DrawerContent className="gap-4.5 px-6 pt-4.5 pb-[max(0.5rem,var(--inset-bottom))]">
        <div className="flex flex-col gap-1">
          <DrawerTitle>{title}</DrawerTitle>
          {line && (
            <p className="leading-[1.45] text-muted-foreground">{line}</p>
          )}
        </div>
        {children}
      </DrawerContent>
    </Drawer>
  );
}

export function Actions({
  name,
  problem,
  isDisabled = false,
  children,
}: {
  readonly name: string;
  readonly problem?: Problem;
  readonly isDisabled?: boolean;
  readonly children?: ReactNode;
}) {
  return (
    <SaveActions
      name={name}
      saving={{
        problem,
        attempt: 0,
        clearProblem: doNothing,
        save: () => Promise.resolve(),
      }}
      isDisabled={isDisabled}
      onCancel={doNothing}
    >
      {children}
    </SaveActions>
  );
}

export function TextAction({
  className = "",
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <Button
      variant="link"
      size="compact"
      className={`font-black underline ${className}`}
    >
      {children}
    </Button>
  );
}

export function Hint({ children }: { readonly children: ReactNode }) {
  return (
    <p className="min-w-0 flex-1 text-sm leading-[1.4] text-muted-foreground">
      {children}
    </p>
  );
}
