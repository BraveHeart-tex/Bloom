import type { LabTickets } from "./lab.tsx";
import { LabIndex } from "./526/A-Lab-index.tsx";
import { LabOverview } from "./526/A-Lab-overview.tsx";
import { LabRecovery } from "./526/A-Lab-recovery.tsx";
import { FitsThePhoneDecember } from "./414/A-Calendar-1-december.tsx";
import { FitsThePhoneToday } from "./414/A-Today-3-window.tsx";
import { FitsThePhoneInsights } from "./414/A-Insights.tsx";
import { CalendarLogged } from "./428/A-Calendar-logged.tsx";
import { TodayRecorded } from "./428/A-Today-recorded.tsx";
import { OpenCardsLogged } from "./513/G-Day-2-logged.tsx";
import { InTheDayStart } from "./516/A-Day-1-start.tsx";
import { InTheDayMarkBetween } from "./516/A-Mark-1-between.tsx";
import { InTheDayRemove } from "./516/A-Remove-1-question.tsx";
import { CueWholeMonth } from "./516/S-Calendar-1-whole-month.tsx";
import { SplitUnanswered } from "./516/S-Split-1-unanswered.tsx";
import { SplitToday } from "./516/S-Split-4-today.tsx";
import { InTheDayEmptyMonth } from "./516/A-Calendar-1-empty-month.tsx";
import { ShortDayNone } from "./561/B-Day-1-none.tsx";
import { ShortDayTwo } from "./561/B-Day-2-two.tsx";
import { ShortFormNew } from "./561/B-Form-1-new.tsx";
import { ShortFormEdit } from "./561/B-Form-3-edit.tsx";
import { SettingsOn } from "./561/S-Settings-2-on.tsx";
import { CalendarPresence } from "./561/S-Calendar-1-presence.tsx";
import { DeleteQuestion } from "./561/S-Delete-1-question.tsx";
import { GlancePage } from "./584/D-Insights-page.tsx";
import { GlanceBelow } from "./584/D-Insights-below.tsx";
import { GlanceHistoryShort } from "./584/D-History-1-short.tsx";
import { GlanceSymptoms } from "./584/D-Symptoms-1-many-dates.tsx";
import { GlanceNoSymptoms } from "./584/D-Symptoms-2-none.tsx";
import { GlanceNoPeriods } from "./584/D-Insights-no-periods.tsx";
import { NothingRecorded } from "./584/S-Insights-nothing.tsx";
import { FlowerHomeScreen } from "./520/A-Icon-1-home-screen.tsx";
import { FlowerSizes } from "./520/A-Icon-2-sizes.tsx";
import { RowReady } from "./520/A-Settings-3-ready.tsx";
import { WheelNotSet } from "./606/A-Settings-1-not-set.tsx";
import { WheelChoosing } from "./606/A-Settings-2-choosing.tsx";
import { WheelSet } from "./606/A-Settings-3-set.tsx";
import { WheelNotSaved } from "./606/A-Settings-4-not-saved.tsx";
import { WeekExpected } from "./606/A-Today-1-expected.tsx";
import { LastDayAhead } from "./606/A-Today-2-last-day-ahead.tsx";
import { OneDayExpected } from "./606/S-Calendar-1-expected.tsx";
import { OneDayGone } from "./606/S-Calendar-2-passed.tsx";
import { OneDayPassed } from "./606/S-Today-3-passed.tsx";
import { TwoDatesEmpty } from "./602/A-Record-1-empty.tsx";
import { TwoDatesFilled } from "./602/A-Record-2-filled.tsx";
import { TwoDatesTooFar } from "./602/A-Record-3-too-far.tsx";
import { TwoDatesToday } from "./602/A-Today-ahead.tsx";
import { OneQuestionEmpty } from "./602/B-Record-1-empty.tsx";
import { OneQuestionFilled } from "./602/B-Record-2-filled.tsx";
import { OneQuestionTooFar } from "./602/B-Record-3-too-far.tsx";
import { OneQuestionToday } from "./602/B-Today-ahead.tsx";
import { WheelDatesEmpty } from "./602/C-Record-1-empty.tsx";
import { WheelDatesFilled } from "./602/C-Record-2-filled.tsx";
import { WheelDatesFurthest } from "./602/C-Record-3-furthest.tsx";
import { StepperToday } from "./602/C-Today-ahead.tsx";
import { CalendarAheadFrame } from "./602/S-Calendar-ahead.tsx";
import { ChangeLastDayFrame } from "./602/S-Change-last-day.tsx";
import { DayAheadFrame } from "./602/S-Day-ahead.tsx";
import { LengthNotSet } from "./602/S-Length-1-not-set.tsx";
import { LengthChoosing } from "./602/S-Length-2-choosing.tsx";
import { LengthSet } from "./602/S-Length-3-set.tsx";
import { LengthNotSaved } from "./602/S-Length-4-not-saved.tsx";

export const tickets: LabTickets = {
  606: {
    title: "Cycle length setting and one-day estimate",
    directions: [
      {
        letter: "A",
        name: "Same place, one day",
        pitch:
          "The approved Today screen with one date and one marked day. Cycle length opens a sheet with a phone wheel picker. While a last day is ahead, Today shows only the period, and the estimate waits in Calendar.",
        tradeOffs:
          "The week strip shows the expected day only in its last week. The wheel is a custom control to build and make accessible.",
        frames: {
          "606·A-Settings-1-not-set": WheelNotSet,
          "606·A-Settings-2-choosing": WheelChoosing,
          "606·A-Settings-3-set": WheelSet,
          "606·A-Settings-4-not-saved": WheelNotSaved,
          "606·A-Today-1-expected": WeekExpected,
          "606·A-Today-2-last-day-ahead": LastDayAhead,
        },
      },
      {
        letter: "S",
        name: "Shared states",
        pitch:
          "Today after the expected day, and Calendar before and after it. The same in every direction.",
        tradeOffs: "None: these reuse the approved looks with one day.",
        frames: {
          "606·S-Calendar-1-expected": OneDayExpected,
          "606·S-Calendar-2-passed": OneDayGone,
          "606·S-Today-3-passed": OneDayPassed,
        },
      },
    ],
  },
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
          "513·G-Day-2-logged": OpenCardsLogged,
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
          "516·A-Day-1-start": InTheDayStart,
          "516·A-Mark-1-between": InTheDayMarkBetween,
          "516·A-Remove-1-question": InTheDayRemove,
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
          "516·S-Split-1-unanswered": SplitUnanswered,
          "516·S-Split-4-today": SplitToday,
        },
      },
    ],
  },
  561: {
    title: "Encounter logging and visibility",
    directions: [
      {
        letter: "B",
        name: "Short form",
        pitch:
          "The whole form fits one screen. Protection starts closed, shows what is chosen, and opens to all groups in one tap. In day detail each encounter is one large row that opens it, and Delete is inside.",
        tradeOffs:
          "Choosing a first method takes one more tap, and deleting starts from the opened encounter.",
        frames: {
          "561·B-Day-1-none": ShortDayNone,
          "561·B-Day-2-two": ShortDayTwo,
          "561·B-Form-1-new": ShortFormNew,
          "561·B-Form-3-edit": ShortFormEdit,
        },
      },
      {
        letter: "S",
        name: "Shared states",
        pitch:
          "Settings, the Calendar heart, the outcomes of a save and the delete question. Drawn on the Short form; the messages do not depend on it.",
        tradeOffs: "None: these do not depend on the direction.",
        frames: {
          "561·S-Settings-2-on": SettingsOn,
          "561·S-Calendar-1-presence": CalendarPresence,
          "561·S-Delete-1-question": DeleteQuestion,
        },
      },
    ],
  },
  520: {
    title: "Home Screen icon and offline readiness",
    directions: [
      {
        letter: "A",
        name: "One row",
        pitch:
          "The icon is the companion’s flower, white on rose, and shows no character. Settings gets one more row, Offline use, with its state as the value and a note below the card, like the rest of Settings.",
        tradeOffs:
          "The state is one short value at the end of a row, so it is easy to miss, and the icon says less about who Bloom is.",
        frames: {
          "520·A-Icon-1-home-screen": FlowerHomeScreen,
          "520·A-Icon-2-sizes": FlowerSizes,
          "520·A-Settings-3-ready": RowReady,
        },
      },
    ],
  },
  584: {
    title: "Insights period history, symptoms and empty state",
    directions: [
      {
        letter: "D",
        name: "At a glance",
        pitch:
          "Insights shows the latest 3 periods and one row for each symptom. A period is one line: its dates and a bar whose dark part holds the period days and whose end holds the cycle days. Everything older opens in a sheet, one year at a time.",
        tradeOffs:
          "Older periods and symptom dates are one tap away, and a small key explains the bars.",
        frames: {
          "584·D-Insights-page": GlancePage,
          "584·D-Insights-below": GlanceBelow,
          "584·D-History-1-short": GlanceHistoryShort,
          "584·D-Symptoms-1-many-dates": GlanceSymptoms,
          "584·D-Symptoms-2-none": GlanceNoSymptoms,
          "584·D-Insights-no-periods": GlanceNoPeriods,
        },
      },
      {
        letter: "S",
        name: "Shared states",
        pitch: "Insights with nothing recorded. The same in every direction.",
        tradeOffs: "None: this does not depend on the direction.",
        frames: { "584·S-Insights-nothing": NothingRecorded },
      },
    ],
  },
  602: {
    title: "Record a period whose last day is ahead",
    directions: [
      {
        letter: "A",
        name: "Two dates, one month",
        pitch:
          "Recording on Today uses the sheet Calendar already has: a first and a last day above one month. Today shows the dates and Change last day.",
        tradeOffs:
          "A last day in the next month takes a tap on its tile and a turn of the month.",
        frames: {
          "602·A-Record-1-empty": TwoDatesEmpty,
          "602·A-Record-2-filled": TwoDatesFilled,
          "602·A-Record-3-too-far": TwoDatesTooFar,
          "602·A-Today-ahead": TwoDatesToday,
        },
      },
      {
        letter: "B",
        name: "One question first",
        pitch:
          "The sheet still asks only for the first day, with the last day in a line below. Today adds a strip of the period's days, solid up to today and outlined after it.",
        tradeOffs:
          "Adding a last day takes a second step, and Today's strip repeats what Calendar shows.",
        frames: {
          "602·B-Record-1-empty": OneQuestionEmpty,
          "602·B-Record-2-filled": OneQuestionFilled,
          "602·B-Record-3-too-far": OneQuestionTooFar,
          "602·B-Today-ahead": OneQuestionToday,
        },
      },
      {
        letter: "C",
        name: "Dates on the wheel",
        pitch:
          "The first and the last day are each picked on the wheel, which runs on into the next month and stops 14 days after today. Today keeps Change last day as a quiet link.",
        tradeOffs:
          "No month to look at, and a first day weeks ago takes a long turn. A last day that is too far cannot be chosen, so there is nothing to refuse.",
        frames: {
          "602·C-Record-1-empty": WheelDatesEmpty,
          "602·C-Record-2-filled": WheelDatesFilled,
          "602·C-Record-3-furthest": WheelDatesFurthest,
          "602·C-Today-ahead": StepperToday,
        },
      },
      {
        letter: "S",
        name: "Shared states",
        pitch:
          "The usual period length on the wheel of #606, in the same group; Calendar with days ahead; a day ahead; and changing the last day. The same in every direction.",
        tradeOffs: "None: these do not depend on the direction.",
        frames: {
          "602·S-Calendar-ahead": CalendarAheadFrame,
          "602·S-Change-last-day": ChangeLastDayFrame,
          "602·S-Day-ahead": DayAheadFrame,
          "602·S-Length-1-not-set": LengthNotSet,
          "602·S-Length-2-choosing": LengthChoosing,
          "602·S-Length-3-set": LengthSet,
          "602·S-Length-4-not-saved": LengthNotSaved,
        },
      },
    ],
  },
};
