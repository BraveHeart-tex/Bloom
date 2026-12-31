import type { LabTickets } from "./lab.tsx";
import { LabIndex } from "./526/A-Lab-index.tsx";
import { LabOverview } from "./526/A-Lab-overview.tsx";
import { LabRecovery } from "./526/A-Lab-recovery.tsx";
import { FitsThePhoneDecember } from "./414/A-Calendar-1-december.tsx";
import { FitsThePhoneToday } from "./414/A-Today-3-window.tsx";
import { FitsThePhoneInsights } from "./414/A-Insights.tsx";
import { CalendarLogged } from "./428/A-Calendar-logged.tsx";
import { TodayRecorded } from "./428/A-Today-recorded.tsx";
import { InTheDayStart } from "./516/A-Day-1-start.tsx";
import { InTheDayMarkBetween } from "./516/A-Mark-1-between.tsx";
import { InTheDayRemove } from "./516/A-Remove-1-question.tsx";
import { CueWholeMonth } from "./516/S-Calendar-1-whole-month.tsx";
import { SplitUnanswered } from "./516/S-Split-1-unanswered.tsx";
import { SplitToday } from "./516/S-Split-4-today.tsx";
import { InTheDayEmptyMonth } from "./516/A-Calendar-1-empty-month.tsx";
import { ShortFormNew } from "./561/B-Form-1-new.tsx";
import { ShortFormEdit } from "./561/B-Form-3-edit.tsx";
import { SettingsOn } from "./561/S-Settings-2-on.tsx";
import { CalendarPresence } from "./561/S-Calendar-1-presence.tsx";
import { DeleteQuestion } from "./561/S-Delete-1-question.tsx";
import { GlanceBelow } from "./584/D-Insights-below.tsx";
import { GlanceHistoryShort } from "./584/D-History-1-short.tsx";
import { GlanceSymptoms } from "./584/D-Symptoms-1-many-dates.tsx";
import { GlanceNoPeriods } from "./584/D-Insights-no-periods.tsx";
import { NothingRecorded } from "./584/S-Insights-nothing.tsx";
import { FlowerHomeScreen } from "./520/A-Icon-1-home-screen.tsx";
import { FlowerSizes } from "./520/A-Icon-2-sizes.tsx";
import { RowReady } from "./520/A-Settings-3-ready.tsx";
import { SmallPhotosSeveral } from "./616/A-Day-1-several.tsx";
import { WheelNotSet } from "./606/A-Settings-1-not-set.tsx";
import { WheelChoosing } from "./606/A-Settings-2-choosing.tsx";
import { WheelSet } from "./606/A-Settings-3-set.tsx";
import { WheelNotSaved } from "./606/A-Settings-4-not-saved.tsx";
import { WeekExpected } from "./606/A-Today-1-expected.tsx";
import { LastDayAhead } from "./606/A-Today-2-last-day-ahead.tsx";
import { OneDayExpected } from "./606/S-Calendar-1-expected.tsx";
import { OneDayGone } from "./606/S-Calendar-2-passed.tsx";
import { OneDayPassed } from "./606/S-Today-3-passed.tsx";
import { CalendarAheadFrame } from "./602/A-Calendar-ahead.tsx";
import { ChangeLastDayFrame } from "./602/A-Change-last-day.tsx";
import { DayAheadFrame } from "./602/A-Day-ahead.tsx";
import { LengthNotSet } from "./602/A-Length-1-not-set.tsx";
import { TwoDatesEmpty } from "./602/A-Record-1-empty.tsx";
import { TwoDatesFilled } from "./602/A-Record-2-filled.tsx";
import { TwoDatesLastDay } from "./602/A-Record-4-last-day.tsx";
import { TwoDatesToday } from "./602/A-Today-ahead.tsx";
import { FourAcrossEmpty } from "./615/B-Day-1-empty.tsx";
import { FourAcrossSymptoms } from "./615/B-Day-2-symptoms.tsx";
import { FourAcrossMoods } from "./615/B-Day-3-moods.tsx";
import { FourAcrossFull } from "./615/B-Day-4-full.tsx";
import { RingRecorded } from "./632/A-Calendar-1-recorded.tsx";
import { RingOnlyToday } from "./632/A-Calendar-2-only-today.tsx";
import { RingBusy } from "./632/A-Calendar-3-busy.tsx";
import { RingFirstDay } from "./632/A-Calendar-4-first-day.tsx";
import { RingLastDay } from "./632/A-Calendar-5-last-day.tsx";
import { RingSpottingLogged } from "./632/A-Calendar-6-spotting-logged.tsx";
import { RingExpectedDay } from "./632/A-Calendar-7-expected-day.tsx";
import { RingExpectedRange } from "./632/A-Calendar-8-expected-range.tsx";
import { CutOutRecorded } from "./632/B-Calendar-1-recorded.tsx";
import { CutOutOnlyToday } from "./632/B-Calendar-2-only-today.tsx";
import { CutOutBusy } from "./632/B-Calendar-3-busy.tsx";
import { CutOutFirstDay } from "./632/B-Calendar-4-first-day.tsx";
import { CutOutLastDay } from "./632/B-Calendar-5-last-day.tsx";
import { CutOutSpottingLogged } from "./632/B-Calendar-6-spotting-logged.tsx";
import { CutOutExpectedDay } from "./632/B-Calendar-7-expected-day.tsx";
import { CutOutExpectedRange } from "./632/B-Calendar-8-expected-range.tsx";
import { UnderlineRecorded } from "./632/C-Calendar-1-recorded.tsx";
import { UnderlineOnlyToday } from "./632/C-Calendar-2-only-today.tsx";
import { UnderlineBusy } from "./632/C-Calendar-3-busy.tsx";
import { UnderlineFirstDay } from "./632/C-Calendar-4-first-day.tsx";
import { UnderlineLastDay } from "./632/C-Calendar-5-last-day.tsx";
import { UnderlineSpottingLogged } from "./632/C-Calendar-6-spotting-logged.tsx";
import { UnderlineExpectedDay } from "./632/C-Calendar-7-expected-day.tsx";
import { UnderlineExpectedRange } from "./632/C-Calendar-8-expected-range.tsx";
import { CutOutKeyOpen } from "./632/B-Key-open.tsx";
import { DayBeforeStart } from "./632/S-Day-1-before-start.tsx";
import { DayAfterPeriod } from "./632/S-Day-2-after-period.tsx";
import { PastMonthNoMarks } from "./632/S-Calendar-past-none.tsx";

export const tickets: LabTickets = {
  615: {
    title: "More symptoms and moods",
    directions: [
      {
        letter: "B",
        name: "Four across",
        pitch:
          "Eight moods fill two even rows of four, like Flow. Pain is the bolt from Headache. Sensitive has welling eyes, and Mood swings is a happy face in front of a sad one.",
        tradeOffs:
          "Moods and symptoms no longer share columns. The two small faces have little room for detail.",
        frames: {
          "615·B-Day-1-empty": FourAcrossEmpty,
          "615·B-Day-2-symptoms": FourAcrossSymptoms,
          "615·B-Day-3-moods": FourAcrossMoods,
          "615·B-Day-4-full": FourAcrossFull,
        },
      },
    ],
  },
  616: {
    title: "Discharge tiles",
    directions: [
      {
        letter: "A",
        name: "Small round photos",
        pitch:
          "The photo is a 40 px circle inside the tile, so the label and its description do the explaining.",
        tradeOffs:
          "Sticky and Creamy look more alike than at 64 px. Their descriptions tell them apart.",
        frames: {
          "616·A-Day-1-several": SmallPhotosSeveral,
        },
      },
    ],
  },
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
          "584·D-Insights-below": GlanceBelow,
          "584·D-History-1-short": GlanceHistoryShort,
          "584·D-Symptoms-1-many-dates": GlanceSymptoms,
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
          "Recording on Today uses the sheet Calendar already has: a first and a last day above one month, with the last day filled in from the usual period length. The length is picked on a wheel in Settings. In Calendar a period is solid up to today and outlined after it.",
        tradeOffs:
          "A last day in the next month takes a tap on its tile and a turn of the month.",
        frames: {
          "602·A-Calendar-ahead": CalendarAheadFrame,
          "602·A-Change-last-day": ChangeLastDayFrame,
          "602·A-Day-ahead": DayAheadFrame,
          "602·A-Length-1-not-set": LengthNotSet,
          "602·A-Record-1-empty": TwoDatesEmpty,
          "602·A-Record-2-filled": TwoDatesFilled,
          "602·A-Record-4-last-day": TwoDatesLastDay,
          "602·A-Today-ahead": TwoDatesToday,
        },
      },
    ],
  },
  632: {
    title: "Calmer Calendar key, marks and spotting heads-up",
    directions: [
      {
        letter: "A",
        name: "Quiet line",
        pitch:
          "The key is one small line under the month, with no card or heading, and names only what the month shows. Today is a ring around its number, white on a period. Other logs are a blue dot. The spotting heads-up is a hollow drop, and logged spotting stays a filled one.",
        tradeOffs:
          "The labels are small, and a ring is quieter than today's disc.",
        frames: {
          "632·A-Calendar-1-recorded": RingRecorded,
          "632·A-Calendar-2-only-today": RingOnlyToday,
          "632·A-Calendar-3-busy": RingBusy,
          "632·A-Calendar-4-first-day": RingFirstDay,
          "632·A-Calendar-5-last-day": RingLastDay,
          "632·A-Calendar-6-spotting-logged": RingSpottingLogged,
          "632·A-Calendar-7-expected-day": RingExpectedDay,
          "632·A-Calendar-8-expected-range": RingExpectedRange,
        },
      },
      {
        letter: "B",
        name: "On request",
        pitch:
          "The key becomes one link that opens the marks of the month in a small sheet. The spotting heads-up is a hollow drop and a sentence under the month. Today is a white disc on a period and keeps the dark disc elsewhere. Other logs are a short gray line.",
        tradeOffs: "Looking up a mark takes a tap, and today has two looks.",
        frames: {
          "632·B-Calendar-1-recorded": CutOutRecorded,
          "632·B-Calendar-2-only-today": CutOutOnlyToday,
          "632·B-Calendar-3-busy": CutOutBusy,
          "632·B-Calendar-4-first-day": CutOutFirstDay,
          "632·B-Calendar-5-last-day": CutOutLastDay,
          "632·B-Calendar-6-spotting-logged": CutOutSpottingLogged,
          "632·B-Calendar-7-expected-day": CutOutExpectedDay,
          "632·B-Calendar-8-expected-range": CutOutExpectedRange,
          "632·B-Key-open": CutOutKeyOpen,
        },
      },
      {
        letter: "C",
        name: "In the card",
        pitch:
          "The key is the last line of the month's card and gives the dates of the spotting heads-up and the estimate. The two heads-up days share a soft strip. Today is an underlined number. Other logs are a green check.",
        tradeOffs:
          "The strip adds a shape to the month, the underline is easy to miss, and a check can read as a task that is done.",
        frames: {
          "632·C-Calendar-1-recorded": UnderlineRecorded,
          "632·C-Calendar-2-only-today": UnderlineOnlyToday,
          "632·C-Calendar-3-busy": UnderlineBusy,
          "632·C-Calendar-4-first-day": UnderlineFirstDay,
          "632·C-Calendar-5-last-day": UnderlineLastDay,
          "632·C-Calendar-6-spotting-logged": UnderlineSpottingLogged,
          "632·C-Calendar-7-expected-day": UnderlineExpectedDay,
          "632·C-Calendar-8-expected-range": UnderlineExpectedRange,
        },
      },
      {
        letter: "S",
        name: "Shared states",
        pitch:
          "A past month with nothing to name has no key, and day detail says why spotting is possible. The same in every direction.",
        tradeOffs: "None: these do not depend on the direction.",
        frames: {
          "632·S-Calendar-past-none": PastMonthNoMarks,
          "632·S-Day-1-before-start": DayBeforeStart,
          "632·S-Day-2-after-period": DayAfterPeriod,
        },
      },
    ],
  },
};
