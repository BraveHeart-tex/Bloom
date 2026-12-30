import { webRoutes } from "@bloom/contracts/web-routes";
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
  methodsText,
  nameOf,
  orgasmText,
  periods,
} from "./encounters.ts";
import { HeartIcon } from "./heart-icons.tsx";
import { Inserted } from "./inserted.tsx";

const doNothing = () => undefined;

function atTheEnd(host: HTMLElement) {
  const last = [
    ...document.querySelectorAll<HTMLElement>("[role=dialog] section h3"),
  ]
    .find(({ textContent }) => textContent === "Discharge")
    ?.closest("section");
  last?.after(host);
  if (last)
    requestAnimationFrame(() => {
      host.firstElementChild?.scrollIntoView({ block: "end" });
    });
  return last !== undefined;
}

export function DraftDay({
  encounters,
  children,
}: {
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
      <Inserted place={atTheEnd}>
        <EncounterCard encounters={encounters} />
      </Inserted>
      {children}
    </ShellFrame>
  );
}

function EncounterCard({
  encounters,
}: {
  readonly encounters: readonly Answers[];
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="flex scroll-mb-5 flex-col gap-2 rounded-2xl bg-card p-4 text-card-foreground shadow-card"
    >
      <h3 id={id} className="text-xl leading-5.5 font-black">
        Sexual activity
      </h3>
      {encounters.length > 0 && (
        <ul className="divide-y divide-border">
          {encounters.map((encounter, index) => (
            <li key={index}>
              <button
                type="button"
                className="flex min-h-15 w-full items-center gap-3 py-2 text-left"
              >
                <span className="sr-only">Edit encounter {index + 1}, </span>
                <Summary encounter={encounter} />
                <span className="text-muted-foreground">
                  <ChevronIcon />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="secondary"
        size="compact"
        className="mt-1.5 gap-1.5 font-black"
      >
        <PlusIcon />
        {encounters.length > 0 ? "Add another encounter" : "Add encounter"}
      </Button>
    </section>
  );
}

function Summary({ encounter }: { readonly encounter: Answers }) {
  const details = [methodsText(encounter), orgasmText(encounter)].filter(
    Boolean,
  );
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
        {details.map((detail) => (
          <span
            key={detail}
            className="block text-sm font-semibold text-muted-foreground"
          >
            {detail}
          </span>
        ))}
      </span>
    </span>
  );
}
