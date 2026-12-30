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
import { AllOpenDayNone } from "./561/A-Day-1-none.tsx";
import { AllOpenDayTwo } from "./561/A-Day-2-two.tsx";
import { AllOpenFormNew } from "./561/A-Form-1-new.tsx";
import { AllOpenFormMethods } from "./561/A-Form-2-methods.tsx";
import { AllOpenFormEdit } from "./561/A-Form-3-edit.tsx";
import { ShortDayNone } from "./561/B-Day-1-none.tsx";
import { ShortDayTwo } from "./561/B-Day-2-two.tsx";
import { ShortFormNew } from "./561/B-Form-1-new.tsx";
import { ShortFormMethods } from "./561/B-Form-2-methods.tsx";
import { ShortFormEdit } from "./561/B-Form-3-edit.tsx";
import { GroupRowsDayNone } from "./561/C-Day-1-none.tsx";
import { GroupRowsDayTwo } from "./561/C-Day-2-two.tsx";
import { GroupRowsFormNew } from "./561/C-Form-1-new.tsx";
import { GroupRowsFormMethods } from "./561/C-Form-2-methods.tsx";
import { GroupRowsFormEdit } from "./561/C-Form-3-edit.tsx";
import { SettingsOff } from "./561/S-Settings-1-off.tsx";
import { SettingsOn } from "./561/S-Settings-2-on.tsx";
import { SettingsNotSaved } from "./561/S-Settings-3-not-saved.tsx";
import { CalendarPresence } from "./561/S-Calendar-1-presence.tsx";
import { FormNoneUsed } from "./561/S-Form-4-none-used.tsx";
import { FormSaving } from "./561/S-Form-5-saving.tsx";
import { FormNotSaved } from "./561/S-Form-6-not-saved.tsx";
import { FormChanged } from "./561/S-Form-7-changed.tsx";
import { DeleteQuestion } from "./561/S-Delete-1-question.tsx";
import { DeleteNotDeleted } from "./561/S-Delete-2-not-deleted.tsx";
import { DeleteChanged } from "./561/S-Delete-3-changed.tsx";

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
        letter: "A",
        name: "Everything open",
        pitch:
          "The approved 85·A-Encounter form as drawn: every protection method is in view. Encounters sit at the end of day detail, each with its own Edit and Delete.",
        tradeOffs:
          "The form is about two screens long, and Edit and Delete repeat on every row, close together.",
        frames: {
          "561·A-Day-1-none": AllOpenDayNone,
          "561·A-Day-2-two": AllOpenDayTwo,
          "561·A-Form-1-new": AllOpenFormNew,
          "561·A-Form-2-methods": AllOpenFormMethods,
          "561·A-Form-3-edit": AllOpenFormEdit,
        },
      },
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
          "561·B-Form-2-methods": ShortFormMethods,
          "561·B-Form-3-edit": ShortFormEdit,
        },
      },
      {
        letter: "C",
        name: "Method groups",
        pitch:
          "Encounters sit right under Period, seen as the day opens. In the form the five groups are rows that open one at a time.",
        tradeOffs:
          "Intimate details show as soon as a day opens, and methods from two groups take two openings.",
        frames: {
          "561·C-Day-1-none": GroupRowsDayNone,
          "561·C-Day-2-two": GroupRowsDayTwo,
          "561·C-Form-1-new": GroupRowsFormNew,
          "561·C-Form-2-methods": GroupRowsFormMethods,
          "561·C-Form-3-edit": GroupRowsFormEdit,
        },
      },
      {
        letter: "S",
        name: "Shared states",
        pitch:
          "Settings, the Calendar heart, the outcomes of a save and the delete question. Drawn on the Short form; the messages are the same in every direction.",
        tradeOffs: "None: these do not depend on the direction.",
        frames: {
          "561·S-Settings-1-off": SettingsOff,
          "561·S-Settings-2-on": SettingsOn,
          "561·S-Settings-3-not-saved": SettingsNotSaved,
          "561·S-Calendar-1-presence": CalendarPresence,
          "561·S-Form-4-none-used": FormNoneUsed,
          "561·S-Form-5-saving": FormSaving,
          "561·S-Form-6-not-saved": FormNotSaved,
          "561·S-Form-7-changed": FormChanged,
          "561·S-Delete-1-question": DeleteQuestion,
          "561·S-Delete-2-not-deleted": DeleteNotDeleted,
          "561·S-Delete-3-changed": DeleteChanged,
        },
      },
    ],
  },
};
