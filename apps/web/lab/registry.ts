import type { LabTickets } from "./lab.tsx";
import { LabIndex } from "./526/A-Lab-index.tsx";
import { LabOverview } from "./526/A-Lab-overview.tsx";
import { LabRecovery } from "./526/A-Lab-recovery.tsx";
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
import { InTheDayStart } from "./516/A-Day-1-start.tsx";
import { InTheDayMarkBetween } from "./516/A-Mark-1-between.tsx";
import { InTheDayMarkBefore } from "./516/A-Mark-2-before.tsx";
import { InTheDayMarkAfter } from "./516/A-Mark-3-after.tsx";
import { InTheDayMarkFailed } from "./516/A-Mark-4-failed.tsx";
import { InTheDayMarked } from "./516/A-Day-2-marked.tsx";
import { InTheDayRemove } from "./516/A-Remove-1-question.tsx";
import { CueWholeMonth } from "./516/S-Calendar-1-whole-month.tsx";
import { CueLatest } from "./516/S-Calendar-2-latest.tsx";
import { CueBothSides } from "./516/S-Calendar-3-both-sides.tsx";
import { SplitUnanswered } from "./516/S-Split-1-unanswered.tsx";
import { SplitAnswered } from "./516/S-Split-2-answered.tsx";
import { SplitFailed } from "./516/S-Split-3-failed.tsx";
import { SplitToday } from "./516/S-Split-4-today.tsx";
import { InTheDayMarkedBefore } from "./516/A-Day-3-marked-before.tsx";
import { InTheDayMarkedLatest } from "./516/A-Day-4-marked-latest.tsx";
import { InTheDayRemoveFailed } from "./516/A-Remove-2-failed.tsx";
import { InTheDayEmptyMonth } from "./516/A-Calendar-1-empty-month.tsx";
import { InTheDayEmptyMonthQuestion } from "./516/A-Calendar-2-question.tsx";

export const tickets: LabTickets = {
  526: {
    title: "Simple design lab navigation",
    directions: [
      {
        letter: "A",
        name: "Plain links",
        pitch:
          "A list of ticket links, an All tickets link above each overview, and one recovery page. Uses the existing typography and text links.",
        tradeOffs:
          "The overview gallery still scrolls horizontally on narrow screens. Navigation labels wrap, and no search or filters are added.",
        frames: {
          "526·A-Lab-index": LabIndex,
          "526·A-Lab-overview": LabOverview,
          "526·A-Lab-recovery": LabRecovery,
        },
      },
    ],
  },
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
  516: {
    title: "Incomplete history gaps",
    directions: [
      {
        letter: "A",
        name: "In the day",
        pitch:
          "Day detail of a day outside a period gets one quiet line, “Don’t remember the dates?”, under Record period. Calendar shows the same line under a past month with no recorded period. Both open one short question, and the marked time is removed in day detail.",
        tradeOffs:
          "Someone with long cycles sees the Calendar line when nothing is missing, and a stretch without a whole empty month is offered only in day detail.",
        frames: {
          "516·A-Calendar-1-empty-month": InTheDayEmptyMonth,
          "516·A-Calendar-2-question": InTheDayEmptyMonthQuestion,
          "516·A-Day-1-start": InTheDayStart,
          "516·A-Mark-1-between": InTheDayMarkBetween,
          "516·A-Mark-2-before": InTheDayMarkBefore,
          "516·A-Mark-3-after": InTheDayMarkAfter,
          "516·A-Mark-4-failed": InTheDayMarkFailed,
          "516·A-Day-2-marked": InTheDayMarked,
          "516·A-Day-3-marked-before": InTheDayMarkedBefore,
          "516·A-Day-4-marked-latest": InTheDayMarkedLatest,
          "516·A-Remove-1-question": InTheDayRemove,
          "516·A-Remove-2-failed": InTheDayRemoveFailed,
        },
      },
      {
        letter: "S",
        name: "Shared states",
        pitch:
          "The Calendar cue, its key entry and the question when a period splits a marked time. They are the same in every direction.",
        tradeOffs: "None: these do not depend on where marking starts.",
        frames: {
          "516·S-Calendar-1-whole-month": CueWholeMonth,
          "516·S-Calendar-2-latest": CueLatest,
          "516·S-Calendar-3-both-sides": CueBothSides,
          "516·S-Split-1-unanswered": SplitUnanswered,
          "516·S-Split-2-answered": SplitAnswered,
          "516·S-Split-3-failed": SplitFailed,
          "516·S-Split-4-today": SplitToday,
        },
      },
    ],
  },
};
