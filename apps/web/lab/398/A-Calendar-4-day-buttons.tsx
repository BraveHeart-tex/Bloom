import { markersInPeriods } from "./accounts.ts";
import { DraftCalendar } from "./draft-calendar.tsx";
import { tucked } from "./looks.ts";

const outlined = {
  ...tucked,
  day: `${tucked.day} outline-1 outline-ring`,
};

export function TuckedDayButtons() {
  return (
    <DraftCalendar state={markersInPeriods} look={outlined}>
      <p className="self-stretch text-sm">
        Annotation: each outline is one day button, 50 x 48 CSS px. It holds the
        number and its markers.
      </p>
    </DraftCalendar>
  );
}
