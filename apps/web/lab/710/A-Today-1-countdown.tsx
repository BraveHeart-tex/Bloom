import { Companion } from "#ui/companion";
import { ExpectedDate, TodayScreen, WeekStrip } from "./parts.tsx";
import { countdown } from "./story.ts";

export function SentenceCountdown() {
  const { lead, count, date } = countdown;
  return (
    <TodayScreen scene={countdown} heroClassName="items-center text-center">
      <Companion pose="waving" className="size-37.5" />
      <h1 className="relative mb-2 text-6xl narrow:text-5xl">
        {lead} {count}
      </h1>
      <ExpectedDate date={date} />
      <WeekStrip scene={countdown} />
    </TodayScreen>
  );
}
