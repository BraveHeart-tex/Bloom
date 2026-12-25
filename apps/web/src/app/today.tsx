import { webRoutes } from "@bloom/contracts/web-routes";
import { periodDuration } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import { Button } from "#ui/button";
import { Companion, type CompanionPose } from "#ui/companion";
import { PlusIcon } from "#ui/icons";
import type { AccountSession, PeriodHistory } from "../local";
import { FailureMessage } from "./access-screens.tsx";
import { linkClassName, sheetClassName } from "./class-names.ts";
import { dateRange, monthDay } from "./dates.ts";
import { PeriodDateForm, type RecordedPeriod } from "./period-date-form.tsx";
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
  const returnTo = useRef<HTMLButtonElement>(null);
  const [asked, setAsked] = useState<{ readonly ending?: RecordedPeriod }>();
  const [isSaved, setIsSaved] = useState(false);
  const close = () => sheet.current?.close();
  const ask = (opener: HTMLButtonElement, ending?: RecordedPeriod) => {
    returnTo.current = opener;
    flushSync(() => {
      setIsSaved(false);
      setAsked(ending ? { ending } : {});
    });
    sheet.current?.showModal();
    sheet.current?.focus();
  };
  const latest = periods.at(-1);
  const isEndUnknown = latest !== undefined && latest.end === undefined;
  const ending = asked?.ending;
  return (
    <>
      {latest ? (
        <LatestPeriod period={latest} />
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
      <div
        className={cn(
          "mt-[min(0.5rem,var(--inset-top))] flex flex-col items-center self-stretch",
          latest ? "gap-2" : "gap-3.5",
        )}
      >
        {isEndUnknown && (
          <Button
            className="w-full"
            onClick={({ currentTarget }) => {
              ask(currentTarget, latest);
            }}
          >
            <PlusIcon />
            Add last day
          </Button>
        )}
        <Button
          ref={record}
          variant={isEndUnknown ? "ghost" : "default"}
          className={cn("w-full", isEndUnknown && "min-h-12")}
          onClick={({ currentTarget }) => {
            ask(currentTarget);
          }}
        >
          <PlusIcon />
          {isEndUnknown ? "Record a new period" : "Record period"}
        </Button>
        {!latest && (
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
        className={cn(
          sheetClassName,
          "gap-4.5 pb-[max(0.5rem,var(--inset-bottom))]",
        )}
        aria-labelledby="period-date-title"
        onClose={() => {
          setAsked(undefined);
          const opener = returnTo.current;
          (opener?.isConnected ? opener : record.current)?.focus();
        }}
      >
        <span className="mx-auto h-1.25 w-9.5 shrink-0 rounded-full bg-border" />
        <div className="flex flex-col gap-1">
          <h2
            className="text-4xl leading-[1.15] font-black"
            id="period-date-title"
          >
            {ending ? "When was the last day?" : "When was the first day?"}
          </h2>
          {ending && (
            <p className="leading-[1.45] text-muted-foreground">
              Your period started {monthDay(ending.start)}.
            </p>
          )}
        </div>
        {asked && (
          <PeriodDateForm
            account={account}
            periods={periods}
            ending={ending}
            onCancel={close}
            onSaved={() => {
              returnTo.current = record.current;
              close();
              setIsSaved(true);
            }}
          />
        )}
      </dialog>
    </>
  );
}

function LatestPeriod({ period }: { readonly period: RecordedPeriod }) {
  const { start, end } = period;
  const days = periodDuration(period);
  return (
    <FocalArea
      pose={end ? "waving" : "hugging"}
      className="gap-[calc(0.25rem+min(0.25rem,var(--inset-top)))] pb-[calc(3.4375rem+min(0.75rem,var(--inset-top)))]"
      companionClassName="size-[calc(8.5rem+min(1.25rem,var(--inset-top)))]"
    >
      <h1 className="leading-[1.05]">
        <span className="mb-1.5 block text-lg font-extrabold tracking-normal text-muted-foreground">
          {end ? "Your last period" : "Your period started"}
        </span>{" "}
        <span className="block text-6xl">{dateRange(start, end ?? start)}</span>
      </h1>
      <p className="leading-[1.45] text-muted-foreground">
        {days === undefined
          ? "Last day not recorded yet."
          : days === 1
            ? "1 day"
            : `${String(days)} days`}
      </p>
    </FocalArea>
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
