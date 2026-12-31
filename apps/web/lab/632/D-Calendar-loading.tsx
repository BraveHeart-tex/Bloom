import { calendarMonth } from "@bloom/domain";
import { HistoryPlaceholder } from "#ui/history-placeholder";
import { DraftMonth } from "./draft-month.tsx";
import { onlyToday } from "./scenes.ts";

const { today } = onlyToday;
const { days, blanks } = calendarMonth(today);

export function MarksLoading() {
  return (
    <DraftMonth today={today} isLoading>
      <div aria-hidden="true" className="grid grid-cols-7 gap-y-3.5 pb-2">
        {days.map((day, index) => (
          <div
            key={day}
            className="flex h-12 justify-center pt-0.5"
            style={index === 0 ? { gridColumnStart: blanks + 1 } : undefined}
          >
            <HistoryPlaceholder className="size-7" />
          </div>
        ))}
      </div>
    </DraftMonth>
  );
}
