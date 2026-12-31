import { formatCalendarDate } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { DrawerContent, DrawerTitle } from "#ui/drawer";
import type { Look } from "./draft-today.tsx";
import { estimated, pastEstimated } from "./parts.tsx";
import type { Answer, Scene, Span } from "./story.ts";

function Sheet({
  title,
  onClose,
  children,
}: {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}) {
  return (
    <DrawerContent className="gap-4 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))]">
      <div className="flex items-center justify-between gap-3">
        <DrawerTitle>{title}</DrawerTitle>
        <Button
          variant="secondary"
          size="compact"
          className="px-5 font-black"
          onClick={onClose}
        >
          Done
        </Button>
      </div>
      {children}
    </DrawerContent>
  );
}

function Result({ answer }: { readonly answer: Answer }) {
  return (
    <>
      {answer.result && (
        <p className="text-xl leading-[1.3] font-black">{answer.result}</p>
      )}
      {answer.detail && (
        <p className="leading-[1.4] font-bold text-muted-foreground">
          {answer.detail}
        </p>
      )}
    </>
  );
}

function Explanation({ answer }: { readonly answer: Answer }) {
  return (
    <div className="flex flex-col gap-3 leading-[1.45]">
      {answer.text.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </div>
  );
}

const dayNumber = (day: CalendarDate) => Date.parse(day) / 86_400_000;
const shortDay = (day: CalendarDate) =>
  formatCalendarDate(day, { month: "short", day: "numeric" });

function CycleLine({
  scene,
  span,
}: {
  readonly scene: Scene;
  readonly span: Span;
}) {
  const first = dayNumber(scene.start);
  const total = dayNumber(scene.may.to) - first + 1;
  const at = ({ from, to }: Span) => ({
    left: `${String(((dayNumber(from) - first) / total) * 100)}%`,
    width: `${String(((dayNumber(to) - dayNumber(from) + 1) / total) * 100)}%`,
  });
  const look = scene.isPassed ? pastEstimated : estimated;
  return (
    <div
      aria-hidden="true"
      className="flex flex-col gap-2 rounded-xl bg-card-muted px-4 py-3.5"
    >
      <div className="relative h-8 rounded-full bg-muted">
        <span
          className="absolute inset-y-0 rounded-full bg-primary"
          style={at({ from: scene.start, to: scene.end ?? scene.start })}
        />
        <span
          className={cn(
            "absolute inset-y-0 min-w-4 rounded-full border-2",
            look.className,
          )}
          style={{ ...at(span), ...look.style }}
        />
      </div>
      <div className="flex justify-between text-sm font-extrabold">
        <span>{shortDay(scene.start)}</span>
        <span className="text-muted-foreground">
          {span.from === span.to
            ? shortDay(span.from)
            : `${shortDay(span.from)} to ${shortDay(span.to)}`}
        </span>
      </div>
    </div>
  );
}

export const plainAnswer: Look = {
  opens: "sheet",
  lastDay: "button",
  Opened: ({ scene, row, onClose }) => {
    const answer = row?.answer ?? scene.explanation;
    return (
      <Sheet title={row?.name ?? "How this is estimated"} onClose={onClose}>
        {answer.result && (
          <div className="flex flex-col gap-1 rounded-xl bg-card-muted px-4 py-3.5">
            <Result answer={answer} />
          </div>
        )}
        <Explanation answer={answer} />
      </Sheet>
    );
  },
};

export const cycleLine: Look = {
  opens: "sheet",
  estimatesFirst: true,
  lastDay: "card",
  Opened: ({ scene, row, onClose }) => {
    const answer = row?.answer ?? scene.explanation;
    const span = row ? row.span : scene.may;
    return (
      <Sheet title={row?.name ?? "How this is estimated"} onClose={onClose}>
        {answer.result && (
          <div className="flex flex-col gap-1">
            <Result answer={answer} />
          </div>
        )}
        {span && <CycleLine scene={scene} span={span} />}
        <Explanation answer={answer} />
      </Sheet>
    );
  },
};

export const inPlace: Look = {
  opens: "in place",
  lastDay: "link",
  Opened: ({ scene, row }) => (
    <div
      className={cn(
        "flex flex-col gap-3 text-left",
        row
          ? "px-3.5 pb-4"
          : "relative mt-4 self-stretch rounded-2xl bg-card/70 p-4",
      )}
    >
      {row?.answer.result && (
        <div className="flex flex-col gap-1">
          <Result answer={row.answer} />
        </div>
      )}
      <Explanation answer={row?.answer ?? scene.explanation} />
    </div>
  ),
};
