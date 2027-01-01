import { Companion } from "#ui/companion";
import { ExpectedDate, TodayScreen, WeekStrip } from "./parts.tsx";
import { countdown } from "./story.ts";

export function BesideCountdown() {
  const { count, date } = countdown;
  return (
    <TodayScreen scene={countdown}>
      <div className="relative flex items-center justify-between gap-2 pt-3">
        <div className="flex flex-col items-start gap-2">
          <h1 className="text-6xl narrow:text-5xl">
            Period <span className="block">in {count}</span>
          </h1>
          <ExpectedDate date={date} />
        </div>
        <Companion pose="waving" className="size-37.5" />
      </div>
      <WeekStrip scene={countdown} />
    </TodayScreen>
  );
}
