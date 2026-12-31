import { CalendarIcon } from "#ui/icons";
import { DraftLastDay } from "./draft-last-day.tsx";
import { InfoButton } from "./parts.tsx";

export function CardLastDayAhead() {
  return (
    <DraftLastDay>
      <div className="flex min-h-16 items-center gap-3 self-stretch rounded-2xl bg-card py-2 pr-1.5 pl-3.5 shadow-card">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-accent text-accent-foreground [&_svg]:size-5">
          <CalendarIcon />
        </span>
        <p className="flex-1 leading-[1.3] font-bold">
          Your period may start around{" "}
          <span className="font-black whitespace-nowrap">July 22</span>
        </p>
        <InfoButton />
      </div>
    </DraftLastDay>
  );
}
