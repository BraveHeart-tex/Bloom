import type { LabTickets } from "./lab.tsx";
import { TuckedAdjacentWeeks } from "./398/A-Calendar-1-adjacent-weeks.tsx";
import { TuckedInPeriod } from "./398/A-Calendar-2-in-period.tsx";
import { TuckedOnToday } from "./398/A-Calendar-3-on-today.tsx";
import { InsideAdjacentWeeks } from "./398/B-Calendar-1-adjacent-weeks.tsx";
import { InsideInPeriod } from "./398/B-Calendar-2-in-period.tsx";
import { InsideOnToday } from "./398/B-Calendar-3-on-today.tsx";
import { WeekLinesAdjacentWeeks } from "./398/C-Calendar-1-adjacent-weeks.tsx";
import { WeekLinesInPeriod } from "./398/C-Calendar-2-in-period.tsx";
import { WeekLinesOnToday } from "./398/C-Calendar-3-on-today.tsx";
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
        },
      },
      {
        letter: "B",
        name: "Inside the day",
        pitch:
          "Number and markers share one taller day shape, so a period or today holds its markers inside its own fill.",
        tradeOffs:
          "Markers turn white on a period or today, so there the key matches by shape, not color. The period band gets heavier, and numbers sit above its middle on days without markers.",
        frames: {
          "398·B-Calendar-1-adjacent-weeks": InsideAdjacentWeeks,
          "398·B-Calendar-2-in-period": InsideInPeriod,
          "398·B-Calendar-3-on-today": InsideOnToday,
        },
      },
      {
        letter: "C",
        name: "Week lines",
        pitch:
          "A thin line separates the weeks, so each marker belongs to the row it is in. The band and disc stay close to today’s size.",
        tradeOffs:
          "Adds four or five lines to a calm screen, and the marker is still a little further from its number than in A.",
        frames: {
          "398·C-Calendar-1-adjacent-weeks": WeekLinesAdjacentWeeks,
          "398·C-Calendar-2-in-period": WeekLinesInPeriod,
          "398·C-Calendar-3-on-today": WeekLinesOnToday,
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
