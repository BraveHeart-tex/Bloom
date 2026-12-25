import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Companion, type CompanionPose } from "#ui/companion";
import type { AccountSession, PeriodHistory } from "../local";
import { FailureMessage } from "./access-screens.tsx";
import { linkClassName } from "./class-names.ts";
import { monthDay } from "./dates.ts";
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
      return <PeriodToday periods={history.value.periods} />;
  }
}

function PeriodToday({ periods }: Pick<PeriodHistory, "periods">) {
  const latest = periods.at(-1);
  if (latest !== undefined && latest.end === undefined) {
    return (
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
    );
  }
  return (
    <>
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
      <Link
        className={`${linkClassName} self-center underline`}
        to={webRoutes.calendar}
      >
        Add earlier periods in Calendar
      </Link>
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
