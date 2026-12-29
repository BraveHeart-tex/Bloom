import type { LabTickets } from "./lab.tsx";
import { FitsThePhoneDecember } from "./414/A-Calendar-1-december.tsx";
import { FitsThePhoneToday } from "./414/A-Today-3-window.tsx";
import { FitsThePhoneInsights } from "./414/A-Insights.tsx";
import { CalendarLogged } from "./428/A-Calendar-logged.tsx";
import { TodayRecorded } from "./428/A-Today-recorded.tsx";
import { OpenCardsEmpty } from "./513/G-Day-1-empty.tsx";
import { OpenCardsLogged } from "./513/G-Day-2-logged.tsx";
import { OpenCardsFromToday } from "./513/G-Day-3-from-today.tsx";
import { OpenCardsSymptoms } from "./513/G-Day-4-symptoms.tsx";
import { OpenCardsDischargeSeveral } from "./513/G-Day-5-discharge-several.tsx";
import { OpenCardsSlow } from "./513/G-Day-6-slow.tsx";
import { OpenCardsFailed } from "./513/G-Day-7-failed.tsx";
import { OpenCardsUndo } from "./513/G-Day-8-undo.tsx";
import { OpenCardsFull } from "./513/G-Day-9-full.tsx";
import { OpenCardsFullEnd } from "./513/G-Day-10-full-end.tsx";
import { OpenCardsDischargeOne } from "./513/G-Day-11-discharge-one.tsx";
import { OpenCardsNoneNoticed } from "./513/G-Day-12-none-noticed.tsx";
import { OpenCardsUndoRefused } from "./513/G-Day-13-undo-refused.tsx";
import { OpenCardsFuture } from "./513/G-Day-14-future.tsx";
import { OpenCardsToday } from "./513/G-Today-tiles.tsx";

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
    title: "Calmer day detail",
    directions: [
      {
        letter: "G",
        name: "Open cards",
        pitch:
          "Every section is its own card and always open, so everything that can be logged is in view by scrolling. Nothing expands or collapses.",
        tradeOffs:
          "The day no longer has a short summary, and Energy and Discharge are below the first screen.",
        frames: {
          "513·G-Day-1-empty": OpenCardsEmpty,
          "513·G-Day-2-logged": OpenCardsLogged,
          "513·G-Day-3-from-today": OpenCardsFromToday,
          "513·G-Day-4-symptoms": OpenCardsSymptoms,
          "513·G-Day-5-discharge-several": OpenCardsDischargeSeveral,
          "513·G-Day-6-slow": OpenCardsSlow,
          "513·G-Day-7-failed": OpenCardsFailed,
          "513·G-Day-8-undo": OpenCardsUndo,
          "513·G-Day-9-full": OpenCardsFull,
          "513·G-Day-10-full-end": OpenCardsFullEnd,
          "513·G-Day-11-discharge-one": OpenCardsDischargeOne,
          "513·G-Day-12-none-noticed": OpenCardsNoneNoticed,
          "513·G-Day-13-undo-refused": OpenCardsUndoRefused,
          "513·G-Day-14-future": OpenCardsFuture,
          "513·G-Today-tiles": OpenCardsToday,
        },
      },
    ],
  },
};
