import { type ReactNode, useId } from "react";
import { Button } from "#ui/button";
import {
  BackIcon,
  CalendarIcon,
  ChevronIcon,
  HeartIcon,
  SignOutIcon,
} from "#ui/icons";
import { Switch } from "#ui/switch";
import {
  headerClassName,
  linkClassName,
  mainClassName,
  pageClassName,
} from "../../src/app/class-names.ts";
import { FloatingAlert } from "../../src/app/floating-alert.tsx";
import { OfflineUse } from "../../src/app/offline-use.tsx";
import { readinessAt } from "../fixtures.ts";

const readiness = readinessAt("ready");

export const notSetNote =
  "If your cycle is always the same length, set it to see one expected day instead of a range.";
export const averageNote = "Your recorded cycles average 31 days";

export function DraftSettings({
  cycle,
  note,
  hasFailed = false,
  children,
}: {
  readonly cycle: ReactNode;
  readonly note: string;
  readonly hasFailed?: boolean;
  readonly children?: ReactNode;
}) {
  return (
    <div className={pageClassName}>
      <header className={headerClassName}>
        <a className={`${linkClassName} gap-0.5 text-lg`} href="#today">
          <BackIcon />
          Today
        </a>
        <h1 className="pointer-events-none absolute inset-x-0 text-center text-xl">
          Settings
        </h1>
      </header>
      {hasFailed && (
        <FloatingAlert className="top-[calc(var(--header-gap)+0.25rem)] mt-1 mb-2.5">
          <div className="min-w-0 flex-1 leading-[1.3]">
            <p className="font-extrabold">Not saved</p>
            <p className="text-sm font-semibold text-muted-foreground">
              Cycle length is still 28 days.
            </p>
          </div>
          <Button size="compact" className="px-5 font-black shadow-none">
            Retry
          </Button>
        </FloatingAlert>
      )}
      <main className={`${mainClassName} items-stretch px-4 pt-1.5`}>
        <Group title="Your cycle">
          <div className="rounded-xl bg-card shadow-card">{cycle}</div>
          <Note>{note}</Note>
        </Group>
        <Group title="Sexual activity">
          <label
            htmlFor="draft-activity"
            className="flex min-h-13 items-center gap-3 rounded-xl bg-card pr-3.5 pl-3 font-bold shadow-card"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-lilac text-lilac-foreground">
              <HeartIcon />
            </span>
            <span className="flex-1">Log sexual activity</span>
            <Switch id="draft-activity" checked={false} />
          </label>
          <Note>
            Turn this on to log encounters in a day. Any saved entries are kept
            while it’s off.
          </Note>
        </Group>
        <Group title="This app">
          <OfflineUse readiness={readiness} />
        </Group>
        <Group title="Your data">
          <div className="rounded-xl bg-card shadow-card">
            <button
              type="button"
              className="flex min-h-11.5 w-full items-center gap-3 rounded-xl py-1.5 pr-3.5 pl-3 text-left font-bold"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-accent text-accent-foreground">
                <SignOutIcon />
              </span>
              Sign out
            </button>
          </div>
        </Group>
      </main>
      {children}
    </div>
  );
}

function Group({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="flex flex-col gap-1.5" aria-labelledby={id}>
      <h2
        className="ml-3.5 text-xs font-black tracking-[0.06em] text-muted-foreground uppercase"
        id={id}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function Note({ children }: { readonly children: ReactNode }) {
  return (
    <p className="mx-3.5 text-xs leading-[1.35] font-bold text-muted-foreground">
      {children}
    </p>
  );
}

export function CycleIcon() {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-accent text-accent-foreground [&_svg]:size-5">
      <CalendarIcon />
    </span>
  );
}

export function LengthRow({
  days,
  onOpen,
}: {
  readonly days?: number | undefined;
  readonly onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className="flex min-h-13 w-full items-center gap-3 rounded-xl pr-3.5 pl-3 text-left font-bold focus-visible:-outline-offset-2"
      onClick={onOpen}
    >
      <CycleIcon />
      <span className="flex-1">Cycle length</span>
      <span className="text-md text-muted-foreground">
        {days === undefined ? "Not set" : `${String(days)} days`}
      </span>
      <span className="text-muted-foreground">
        <ChevronIcon />
      </span>
    </button>
  );
}
