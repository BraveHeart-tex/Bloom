import type { LabTickets } from "./lab.tsx";
import { FitsThePhoneDecember } from "./414/A-Calendar-1-december.tsx";
import { FitsThePhoneToday } from "./414/A-Today-3-window.tsx";
import { FitsThePhoneInsights } from "./414/A-Insights.tsx";
import { CalendarLogged } from "./428/A-Calendar-logged.tsx";
import { TodayRecorded } from "./428/A-Today-recorded.tsx";
import { DayListLogged } from "./513/D-Calendar-1-logged.tsx";
import { DayListAllLogged } from "./513/D-Calendar-2-all-logged.tsx";
import { DayListEmpty } from "./513/D-Calendar-3-empty.tsx";
import { DayPictureLogged } from "./513/E-Calendar-1-logged.tsx";
import { DayPictureAllLogged } from "./513/E-Calendar-2-all-logged.tsx";
import { DayPictureEmpty } from "./513/E-Calendar-3-empty.tsx";
import { WeekAndDayLogged } from "./513/F-Calendar-1-logged.tsx";
import { WeekAndDayAllLogged } from "./513/F-Calendar-2-all-logged.tsx";
import { WeekAndDayEmpty } from "./513/F-Calendar-3-empty.tsx";
import { SheetFlow } from "./513/S-Sheet-1-flow.tsx";
import { SheetSymptoms } from "./513/S-Sheet-2-symptoms.tsx";
import { SheetDischarge } from "./513/S-Sheet-3-discharge.tsx";
import { SheetSlow } from "./513/S-Sheet-4-slow.tsx";
import { SheetFailed } from "./513/S-Sheet-5-failed.tsx";
import { SheetUndo } from "./513/S-Sheet-6-undo.tsx";
import { TodayTile } from "./513/S-Today-tile.tsx";
import { CalendarFuture } from "./513/S-Calendar-future.tsx";

export const tickets: LabTickets = {
  414: {
    title: "Narrow-phone typography and Calendar heading reflow",
    directions: [
      {
        letter: "A",
        name: "Fits the phone",
        pitch:
          "Phones narrower than 400 px get titles one step smaller: 26 px on Calendar and Insights, 32 px for Today’s date. The approved 402 px look keeps its sizes. Key labels grow from 14 to 16 px everywhere.",
        tradeOffs:
          "Two sets of title sizes to keep in step, and one new width rule.",
        frames: {
          "414·A-Calendar-1-december": FitsThePhoneDecember,
          "414·A-Today-3-window": FitsThePhoneToday,
          "414·A-Insights": FitsThePhoneInsights,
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
  513: {
    title: "The day under the month",
    directions: [
      {
        letter: "D",
        name: "Day list",
        pitch:
          "The chosen day is a plain list under the month: field on the left, answer on the right. Tap a row to change it.",
        tradeOffs:
          "A fully logged day runs behind the tab bar and needs a short scroll.",
        frames: {
          "513·D-Calendar-1-logged": DayListLogged,
          "513·D-Calendar-2-all-logged": DayListAllLogged,
          "513·D-Calendar-3-empty": DayListEmpty,
        },
      },
      {
        letter: "E",
        name: "Day at a glance",
        pitch:
          "The chosen day is one card of icons and photos, so it can be recognized before it is read.",
        tradeOffs:
          "Taller than the list, so more of a logged day is below the tab bar.",
        frames: {
          "513·E-Calendar-1-logged": DayPictureLogged,
          "513·E-Calendar-2-all-logged": DayPictureAllLogged,
          "513·E-Calendar-3-empty": DayPictureEmpty,
        },
      },
      {
        letter: "F",
        name: "Week and day",
        pitch:
          "Choosing a day folds the month to its week, so the whole day fits on one screen with its icons.",
        tradeOffs:
          "The rest of the month is one more tap away, and the page changes height.",
        frames: {
          "513·F-Calendar-1-logged": WeekAndDayLogged,
          "513·F-Calendar-2-all-logged": WeekAndDayAllLogged,
          "513·F-Calendar-3-empty": WeekAndDayEmpty,
        },
      },
      {
        letter: "S",
        name: "The editing sheet",
        pitch:
          "The same in every direction: a short sheet for one field, with the other fields along the bottom. Today’s tiles open it too.",
        tradeOffs: "Changing a field takes one tap more than logging in place.",
        frames: {
          "513·S-Sheet-1-flow": SheetFlow,
          "513·S-Sheet-2-symptoms": SheetSymptoms,
          "513·S-Sheet-3-discharge": SheetDischarge,
          "513·S-Sheet-4-slow": SheetSlow,
          "513·S-Sheet-5-failed": SheetFailed,
          "513·S-Sheet-6-undo": SheetUndo,
          "513·S-Today-tile": TodayTile,
          "513·S-Calendar-future": CalendarFuture,
        },
      },
    ],
  },
};
