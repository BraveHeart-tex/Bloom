import type { LabTickets } from "./lab.tsx";
import { TuckedAdjacentWeeks } from "./398/A-Calendar-1-adjacent-weeks.tsx";
import { TuckedInPeriod } from "./398/A-Calendar-2-in-period.tsx";
import { TuckedOnToday } from "./398/A-Calendar-3-on-today.tsx";
import { TuckedDayButtons } from "./398/A-Calendar-4-day-buttons.tsx";
import { CalendarLogged } from "./428/A-Calendar-logged.tsx";
import { TodayRecorded } from "./428/A-Today-recorded.tsx";

export const tickets: LabTickets = {
  398: {
    title: "Anchor Calendar log markers to their dates",
    directions: [
      {
        letter: "A",
        name: "Tucked under",
        pitch:
          "Each marker sits right under its own number, and the empty space moves to between the weeks. Marker colors and the key stay as they are.",
        tradeOffs:
          "The period band and today’s disc get slimmer, 32 px instead of 40 px. The grouping relies on spacing alone.",
        frames: {
          "398·A-Calendar-1-adjacent-weeks": TuckedAdjacentWeeks,
          "398·A-Calendar-2-in-period": TuckedInPeriod,
          "398·A-Calendar-3-on-today": TuckedOnToday,
          "398·A-Calendar-4-day-buttons": TuckedDayButtons,
        },
      },
    ],
  },
  428: {
    title: "Production screens",
    directions: [
      {
        letter: "A",
        name: "Production",
        pitch: "What the app looks like now, as the start of the next design.",
        tradeOffs: "None: these are the shipped screens.",
        frames: {
          "428·A-Today-recorded": TodayRecorded,
          "428·A-Calendar-logged": CalendarLogged,
        },
      },
    ],
  },
};
