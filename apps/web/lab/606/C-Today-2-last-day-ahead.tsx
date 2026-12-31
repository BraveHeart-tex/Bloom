import { DraftLastDay } from "./draft-last-day.tsx";
import { EstimateMark, InfoButton } from "./parts.tsx";

export function PanelLastDayAhead() {
  return (
    <DraftLastDay
      inFocal={
        <div className="relative mt-4 flex items-center gap-3 self-stretch rounded-2xl bg-card/70 py-2 pr-1.5 pl-3.5 text-left">
          <span
            aria-hidden="true"
            className="relative flex h-10 w-12 shrink-0 items-center justify-center font-black"
          >
            <EstimateMark className="absolute inset-0" />
            <span className="relative">22</span>
          </span>
          <p className="flex-1 leading-[1.3] font-bold">
            Your period may start around July 22
          </p>
          <InfoButton />
        </div>
      }
    />
  );
}
