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
import { InTheDayStart } from "./516/A-Day-1-start.tsx";
import { InTheDayMarkBetween } from "./516/A-Mark-1-between.tsx";
import { InTheDayMarkBefore } from "./516/A-Mark-2-before.tsx";
import { InTheDayMarkAfter } from "./516/A-Mark-3-after.tsx";
import { InTheDayMarkFailed } from "./516/A-Mark-4-failed.tsx";
import { InTheDayMarked } from "./516/A-Day-2-marked.tsx";
import { InTheDayRemove } from "./516/A-Remove-1-question.tsx";
import { UnderTheMonthEnds } from "./516/B-Calendar-1-ends.tsx";
import { UnderTheMonthLatest } from "./516/B-Calendar-2-latest.tsx";
import { UnderTheMonthMarked } from "./516/B-Calendar-3-marked.tsx";
import { UnderTheMonthFailed } from "./516/B-Calendar-4-failed.tsx";
import { HistoryListAction } from "./516/C-Calendar-1-action.tsx";
import { HistoryListUnmarked } from "./516/C-History-1-unmarked.tsx";
import { HistoryListMarked } from "./516/C-History-2-marked.tsx";
import { HistoryListFailed } from "./516/C-History-3-failed.tsx";
import { CueWholeMonth } from "./516/S-Calendar-1-whole-month.tsx";
import { CueLatest } from "./516/S-Calendar-2-latest.tsx";
import { CueBothSides } from "./516/S-Calendar-3-both-sides.tsx";
import { SplitUnanswered } from "./516/S-Split-1-unanswered.tsx";
import { SplitAnswered } from "./516/S-Split-2-answered.tsx";
import { SplitFailed } from "./516/S-Split-3-failed.tsx";
import { SplitToday } from "./516/S-Split-4-today.tsx";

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
  516: {
    title: "Incomplete history gaps",
    directions: [
      {
        letter: "A",
        name: "In the day",
        pitch:
          "Day detail of a day outside a period gets one quiet line, “Missing a period?”, under Record period. It asks once, says what a mark does, and the marked time then shows in the same place with Remove mark.",
        tradeOffs:
          "Someone who never opens an older day does not find it, and marking takes two taps after the day is open.",
        frames: {
          "516·A-Day-1-start": InTheDayStart,
          "516·A-Mark-1-between": InTheDayMarkBetween,
          "516·A-Mark-2-before": InTheDayMarkBefore,
          "516·A-Mark-3-after": InTheDayMarkAfter,
          "516·A-Mark-4-failed": InTheDayMarkFailed,
          "516·A-Day-2-marked": InTheDayMarked,
          "516·A-Remove-1-question": InTheDayRemove,
        },
      },
      {
        letter: "B",
        name: "Under the month",
        pitch:
          "A card below the month lists the times between periods that touch that month. One tap marks or removes, with no question.",
        tradeOffs:
          "The card stands on Calendar every month for something rarely needed, pushes the key down, and one tap changes what counts as a cycle.",
        frames: {
          "516·B-Calendar-1-ends": UnderTheMonthEnds,
          "516·B-Calendar-2-latest": UnderTheMonthLatest,
          "516·B-Calendar-3-marked": UnderTheMonthMarked,
          "516·B-Calendar-4-failed": UnderTheMonthFailed,
        },
      },
      {
        letter: "C",
        name: "History list",
        pitch:
          "One button on Calendar opens the whole history in order, periods and the times between them, and marks any of them in place.",
        tradeOffs:
          "A new screen that overlaps the period list in Insights, grows long with years of history, and is far from the day someone was looking at.",
        frames: {
          "516·C-Calendar-1-action": HistoryListAction,
          "516·C-History-1-unmarked": HistoryListUnmarked,
          "516·C-History-2-marked": HistoryListMarked,
          "516·C-History-3-failed": HistoryListFailed,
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
