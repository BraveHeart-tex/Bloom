import { addDays } from "@bloom/domain";
import { Companion } from "#ui/companion";
import { ExpectedDate, TodayScreen } from "./parts.tsx";
import { countdown, type Scene } from "./story.ts";

const width = 340;
const radius = 156;
const center = { x: width / 2, y: radius + 14 };

function daysFrom({ start, expected }: Scene) {
  const days = [start];
  for (let day = start; day < expected.to;) {
    day = addDays(day, 1);
    days.push(day);
  }
  return days;
}

function Arch({ scene }: { readonly scene: Scene }) {
  const { today, end, expected } = scene;
  const days = daysFrom(scene);
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${String(width)} ${String(center.y + 12)}`}
      className="w-full"
    >
      {days.map((day, index) => {
        const angle = Math.PI * (1 - index / (days.length - 1));
        const at = {
          cx: center.x + radius * Math.cos(angle),
          cy: center.y - radius * Math.sin(angle),
        };
        if (day === today)
          return (
            <g key={day}>
              <circle {...at} r="10.5" className="fill-card" />
              <circle {...at} r="7.5" className="fill-foreground" />
            </g>
          );
        if (day <= end)
          return <circle key={day} {...at} r="5.5" className="fill-primary" />;
        if (day >= expected.from)
          return (
            <circle
              key={day}
              {...at}
              r="5"
              strokeWidth="1.75"
              strokeDasharray="2.6 1.9"
              className="fill-card stroke-primary"
            />
          );
        return (
          <circle
            key={day}
            {...at}
            r="2.5"
            className={
              day < today ? "fill-muted-foreground" : "fill-past-estimate"
            }
          />
        );
      })}
    </svg>
  );
}

export function ArchCountdown() {
  const { lead, count, date } = countdown;
  return (
    <TodayScreen scene={countdown} heroClassName="items-center text-center">
      <div className="relative mt-1 self-stretch">
        <Arch scene={countdown} />
        <Companion
          pose="waving"
          className="absolute bottom-5 left-1/2 size-37.5 -translate-x-1/2"
        />
        <div
          aria-hidden="true"
          className="flex justify-between text-xs font-bold text-muted-foreground"
        >
          <span>Last period</span>
          <span>Next period</span>
        </div>
      </div>
      <h1 className="relative mt-2 mb-2 text-6xl narrow:text-5xl">
        {lead} {count}
      </h1>
      <ExpectedDate date={date} />
    </TodayScreen>
  );
}
