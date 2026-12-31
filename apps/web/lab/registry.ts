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
import { ExpandHistoryShort } from "./584/A-History-1-short.tsx";
import { ExpandHistoryLong } from "./584/A-History-2-long.tsx";
import { ExpandHistoryAll } from "./584/A-History-3-all.tsx";
import { ExpandSymptomsMany } from "./584/A-Symptoms-1-many-dates.tsx";
import { ExpandSymptomsNone } from "./584/A-Symptoms-2-none.tsx";
import { ExpandNoPeriods } from "./584/A-Insights-no-periods.tsx";
import { SheetsHistoryShort } from "./584/B-History-1-short.tsx";
import { SheetsHistoryLong } from "./584/B-History-2-long.tsx";
import { SheetsPage } from "./584/B-Insights-page.tsx";
import { SheetsRows } from "./584/B-Insights-rows.tsx";
import { SheetsSymptomsMany } from "./584/B-Symptoms-1-many-dates.tsx";
import { SheetsSymptomsNone } from "./584/B-Symptoms-2-none.tsx";
import { SheetsNoPeriods } from "./584/B-Insights-no-periods.tsx";
import { StripsHistoryShort } from "./584/C-History-1-short.tsx";
import { StripsHistoryLong } from "./584/C-History-2-long.tsx";
import { StripsSymptomsMany } from "./584/C-Symptoms-1-many-dates.tsx";
import { StripsSymptomsNone } from "./584/C-Symptoms-2-none.tsx";
import { StripsNoPeriods } from "./584/C-Insights-no-periods.tsx";
import { ExpandPage } from "./584/A-Insights-page.tsx";
import { StripsPage } from "./584/C-Insights-page.tsx";
import { NothingRecorded } from "./584/S-Insights-nothing.tsx";
import { FlowerHomeScreen } from "./520/A-Icon-1-home-screen.tsx";
import { FlowerSizes } from "./520/A-Icon-2-sizes.tsx";
import { RowNotYet } from "./520/A-Settings-1-not-yet.tsx";
import { RowPreparing } from "./520/A-Settings-2-preparing.tsx";
import { RowReady } from "./520/A-Settings-3-ready.tsx";
import { RowFailed } from "./520/A-Settings-4-failed.tsx";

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
          "520·A-Settings-1-not-yet": RowNotYet,
          "520·A-Settings-2-preparing": RowPreparing,
          "520·A-Settings-3-ready": RowReady,
          "520·A-Settings-4-failed": RowFailed,
        },
      },
    ],
  },
  584: {
    title: "Insights period history, symptoms and empty state",
    directions: [
      {
        letter: "A",
        name: "Expand in place",
        pitch:
          "One page. Period history shows the latest 6 periods as rows under the summaries, and one button shows all of them under year headings. A symptom opens to its dates where it stands.",
        tradeOffs:
          "Showing two years makes the page long, and Symptoms sits below all of it until it is closed again.",
        frames: {
          "584·A-Insights-page": ExpandPage,
          "584·A-History-1-short": ExpandHistoryShort,
          "584·A-History-2-long": ExpandHistoryLong,
          "584·A-History-3-all": ExpandHistoryAll,
          "584·A-Symptoms-1-many-dates": ExpandSymptomsMany,
          "584·A-Symptoms-2-none": ExpandSymptomsNone,
          "584·A-Insights-no-periods": ExpandNoPeriods,
        },
      },
      {
        letter: "B",
        name: "In sheets",
        pitch:
          "Insights stays short: one row for period history and one for each symptom. Each opens a sheet with only that list. Periods stand on a line, with the days from start to start between them.",
        tradeOffs:
          "Every date is one tap away, so Insights itself shows no list of periods, only the latest one.",
        frames: {
          "584·B-Insights-page": SheetsPage,
          "584·B-Insights-rows": SheetsRows,
          "584·B-History-1-short": SheetsHistoryShort,
          "584·B-History-2-long": SheetsHistoryLong,
          "584·B-Symptoms-1-many-dates": SheetsSymptomsMany,
          "584·B-Symptoms-2-none": SheetsSymptomsNone,
          "584·B-Insights-no-periods": SheetsNoPeriods,
        },
      },
      {
        letter: "C",
        name: "Cycle bars",
        pitch:
          "Each period is a bar as long as its cycle, with the period in the dark part, one year at a time. Symptoms show their days as numbered discs, always open.",
        tradeOffs:
          "The densest to look at. It needs a note to read the bars, it repeats the cycle chart above, and a year takes a tap to change.",
        frames: {
          "584·C-Insights-page": StripsPage,
          "584·C-History-1-short": StripsHistoryShort,
          "584·C-History-2-long": StripsHistoryLong,
          "584·C-Symptoms-1-many-dates": StripsSymptomsMany,
          "584·C-Symptoms-2-none": StripsSymptomsNone,
          "584·C-Insights-no-periods": StripsNoPeriods,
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
};
