import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { type ReactNode, useRef, useState } from "react";
import { Link } from "react-router";
import { Button } from "#ui/button";
import { Companion, type CompanionPose } from "#ui/companion";
import { PlusIcon } from "#ui/icons";
import type { AccountSession, PeriodHistory } from "../local";
import { FailureMessage } from "./access-screens.tsx";
import { linkClassName, sheetClassName } from "./class-names.ts";
import { monthDay } from "./dates.ts";
import { RecordPeriod } from "./record-period.tsx";
import { useProjection } from "./use-projection.ts";

export function Today({ account }: { readonly account: AccountSession }) {
  const history = useProjection(account.observePeriods);
  switch (history.kind) {
    case "loading":
    case "fenced":
      return null;
    case "storage-failed":
      return <FailureMessage failure="storage-failed" />;
    case "read":
      return <PeriodToday account={account} periods={history.value.periods} />;
  }
}

function PeriodToday({
  account,
  periods,
}: {
  readonly account: AccountSession;
  readonly periods: PeriodHistory["periods"];
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  const record = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const close = () => sheet.current?.close();
  const latest = periods.at(-1);
  const isEndUnknown = latest !== undefined && latest.end === undefined;
  return (
    <>
      {isEndUnknown ? (
        <FocalArea
          pose="hugging"
          className="gap-[calc(0.25rem+min(0.25rem,var(--inset-top)))] pb-[calc(3.4375rem+min(0.75rem,var(--inset-top)))]"
          companionClassName="size-[calc(8.5rem+min(1.25rem,var(--inset-top)))]"
        >
          <h1 className="leading-[1.05]">
            <span className="mb-1.5 block text-lg font-extrabold tracking-normal text-muted-foreground">
              Your period started
            </span>{" "}
            <span className="block text-6xl">{monthDay(latest.start)}</span>
          </h1>
          <p className="leading-[1.45] text-muted-foreground">
            Last day not recorded yet.
          </p>
        </FocalArea>
      ) : (
        <FocalArea
          pose="waving"
          className="gap-4.5 pb-24.5"
          companionClassName="mt-2 size-47.5"
        >
          <h1>Hi, I’m Bloom</h1>
          <p className="max-w-75 leading-[1.45] text-muted-foreground">
            Record a period and I’ll show when your next one may start.
          </p>
        </FocalArea>
      )}
      <div className="mt-[min(0.5rem,var(--inset-top))] flex flex-col items-center gap-3.5 self-stretch">
        <Button
          ref={record}
          variant={isEndUnknown ? "ghost" : "default"}
          className={cn("w-full", isEndUnknown && "min-h-12")}
          onClick={() => {
            setIsSaved(false);
            setIsOpen(true);
            sheet.current?.showModal();
            sheet.current?.focus();
          }}
        >
          <PlusIcon />
          {isEndUnknown ? "Record a new period" : "Record period"}
        </Button>
        {!isEndUnknown && (
          <Link
            className={`${linkClassName} underline`}
            to={webRoutes.calendar}
          >
            Add earlier periods in Calendar
          </Link>
        )}
      </div>
      <p role="status" className="sr-only">
        {isSaved && "Saved"}
      </p>
      <dialog
        ref={sheet}
        tabIndex={-1}
        className={cn(sheetClassName, "gap-4.5")}
        aria-labelledby="record-period-title"
        onClose={() => {
          setIsOpen(false);
          record.current?.focus();
        }}
      >
        <span className="mx-auto h-1.25 w-9.5 shrink-0 rounded-full bg-border" />
        <h2
          className="text-4xl leading-[1.15] font-black"
          id="record-period-title"
        >
          When was the first day?
        </h2>
        {isOpen && (
          <RecordPeriod
            account={account}
            periods={periods}
            onCancel={close}
            onSaved={() => {
              close();
              setIsSaved(true);
            }}
          />
        )}
      </dialog>
    </>
  );
}

function FocalArea({
  pose,
  className,
  companionClassName,
  children,
}: {
  readonly pose: CompanionPose;
  readonly className: string;
  readonly companionClassName: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "relative -mx-6 -mt-[calc(var(--header-gap)+3.25rem)] flex flex-col items-center self-stretch overflow-hidden rounded-b-5xl bg-blush px-6 pt-[calc(var(--header-gap)+3.25rem)] text-center",
        className,
      )}
    >
      <div className="absolute -top-22.5 -left-15 size-65 rounded-full bg-card/40" />
      <Companion pose={pose} className={companionClassName} />
      <div className="relative flex flex-col items-center gap-2.5">
        {children}
      </div>
    </section>
  );
}
