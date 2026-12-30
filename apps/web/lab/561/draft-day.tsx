import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { type ReactNode, useId } from "react";
import { Button } from "#ui/button";
import { ChevronIcon, PlusIcon } from "#ui/icons";
import { DayDetailDrawer } from "../../src/app/day-detail.tsx";
import { ShellFrame } from "../shell-frame.tsx";
import { CalendarTab } from "../tabs.tsx";
import {
  account,
  type Answers,
  day,
  detailsOf,
  nameOf,
  periods,
} from "./encounters.ts";
import { HeartIcon } from "./heart-icons.tsx";
import { Inserted } from "./inserted.tsx";

const doNothing = () => undefined;

export type Look = "row-actions" | "tappable" | "under-period";

const headings = () => [
  ...document.querySelectorAll<HTMLElement>("[role=dialog] section h3"),
];
const cardNamed = (name: string) =>
  headings()
    .find(({ textContent }) => textContent === name)
    ?.closest("section");

function atTheEnd(host: HTMLElement) {
  const last = cardNamed("Discharge");
  last?.after(host);
  if (last)
    requestAnimationFrame(() => {
      host.firstElementChild?.scrollIntoView({ block: "end" });
    });
  return last !== undefined;
}

function underPeriod(host: HTMLElement) {
  const period = cardNamed("Period");
  period?.after(host);
  return period !== undefined;
}

export function DraftDay({
  look,
  encounters,
  children,
}: {
  readonly look: Look;
  readonly encounters: readonly Answers[];
  readonly children?: ReactNode;
}) {
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <CalendarTab account={account} />
      <DayDetailDrawer
        isOpen
        opening={0}
        onClose={doNothing}
        account={account}
        periods={periods}
        gaps={[]}
        day={day}
      />
      <Inserted place={look === "under-period" ? underPeriod : atTheEnd}>
        <EncounterCard look={look} encounters={encounters} />
      </Inserted>
      {children}
    </ShellFrame>
  );
}

function EncounterCard({
  look,
  encounters,
}: {
  readonly look: Look;
  readonly encounters: readonly Answers[];
}) {
  const id = useId();
  const isCompact = look !== "tappable";
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "flex scroll-mb-5 flex-col rounded-2xl bg-card text-card-foreground shadow-card",
        isCompact ? "px-4 py-1.5" : "gap-2 p-4",
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between gap-3",
          isCompact && "min-h-11",
        )}
      >
        <h3
          id={id}
          className={cn(
            "font-black",
            look === "under-period" ? "text-base" : "text-xl leading-5.5",
          )}
        >
          Sexual activity
        </h3>
        {isCompact && (
          <Button
            variant="link"
            size="compact"
            className="-mr-3.5 font-black underline"
          >
            Add encounter
          </Button>
        )}
      </div>
      {encounters.length > 0 && (
        <ul
          className={cn(
            "divide-y divide-border",
            isCompact && "border-t border-border",
          )}
        >
          {encounters.map((encounter, index) => (
            <li key={index} className="flex min-h-15 items-center gap-1">
              {look === "row-actions" ? (
                <>
                  <Summary encounter={encounter} />
                  <Button
                    variant="link"
                    size="compact"
                    className="px-2.5 font-black underline"
                    aria-label={`Edit encounter ${String(index + 1)}, ${nameOf(encounter)}`}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="link"
                    size="compact"
                    className="-mr-2.5 px-2.5 font-black text-destructive underline"
                    aria-label={`Delete encounter ${String(index + 1)}, ${nameOf(encounter)}`}
                  >
                    Delete
                  </Button>
                </>
              ) : (
                <button
                  type="button"
                  className="flex min-h-15 flex-1 items-center gap-3 py-2 text-left"
                >
                  <span className="sr-only">Edit encounter {index + 1}, </span>
                  <Summary encounter={encounter} />
                  <span className="text-muted-foreground">
                    <ChevronIcon />
                  </span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!isCompact && (
        <Button
          variant="secondary"
          size="compact"
          className="mt-1.5 gap-1.5 font-black"
        >
          <PlusIcon />
          {encounters.length > 0 ? "Add another encounter" : "Add encounter"}
        </Button>
      )}
    </section>
  );
}

function Summary({ encounter }: { readonly encounter: Answers }) {
  const details = detailsOf(encounter);
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-lilac text-lilac-foreground"
      >
        <HeartIcon />
      </span>
      <span className="min-w-0 leading-[1.3]">
        <span className="block font-extrabold">{nameOf(encounter)}</span>
        {details && (
          <span className="block text-sm font-semibold text-muted-foreground">
            {details}
          </span>
        )}
      </span>
    </span>
  );
}
