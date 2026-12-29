import type { LabTickets } from "./lab.tsx";
import { FitsThePhoneDecember } from "./414/A-Calendar-1-december.tsx";
import { FitsThePhoneToday } from "./414/A-Today-3-window.tsx";
import { FitsThePhoneInsights } from "./414/A-Insights.tsx";
import { CalendarLogged } from "./428/A-Calendar-logged.tsx";
import { TodayRecorded } from "./428/A-Today-recorded.tsx";
import { OneListEmpty } from "./513/A-Day-1-empty.tsx";
import { OneListLogged } from "./513/A-Day-2-logged.tsx";
import { OneListFromToday } from "./513/A-Day-3-from-today.tsx";
import { OneListSymptoms } from "./513/A-Day-4-symptoms.tsx";
import { OneListDischargeOne } from "./513/A-Day-5-discharge-one.tsx";
import { OneListDischargeSeveral } from "./513/A-Day-6-discharge-several.tsx";
import { OneListNoneNoticed } from "./513/A-Day-7-none-noticed.tsx";
import { OneListSlow } from "./513/A-Day-8-slow.tsx";
import { OneListFailed } from "./513/A-Day-9-failed.tsx";
import { OneListUndo } from "./513/A-Day-10-undo.tsx";
import { OwnCardsEmpty } from "./513/B-Day-1-empty.tsx";
import { OwnCardsLogged } from "./513/B-Day-2-logged.tsx";
import { OwnCardsFromToday } from "./513/B-Day-3-from-today.tsx";
import { OwnCardsSymptoms } from "./513/B-Day-4-symptoms.tsx";
import { OwnCardsDischargeOne } from "./513/B-Day-5-discharge-one.tsx";
import { OwnCardsDischargeSeveral } from "./513/B-Day-6-discharge-several.tsx";
import { OwnCardsNoneNoticed } from "./513/B-Day-7-none-noticed.tsx";
import { OwnCardsSlow } from "./513/B-Day-8-slow.tsx";
import { OwnCardsFailed } from "./513/B-Day-9-failed.tsx";
import { OwnCardsUndo } from "./513/B-Day-10-undo.tsx";
import { DockedEditorEmpty } from "./513/C-Day-1-empty.tsx";
import { DockedEditorLogged } from "./513/C-Day-2-logged.tsx";
import { DockedEditorFromToday } from "./513/C-Day-3-from-today.tsx";
import { DockedEditorSymptoms } from "./513/C-Day-4-symptoms.tsx";
import { DockedEditorDischargeOne } from "./513/C-Day-5-discharge-one.tsx";
import { DockedEditorDischargeSeveral } from "./513/C-Day-6-discharge-several.tsx";
import { DockedEditorNoneNoticed } from "./513/C-Day-7-none-noticed.tsx";
import { DockedEditorSlow } from "./513/C-Day-8-slow.tsx";
import { DockedEditorFailed } from "./513/C-Day-9-failed.tsx";
import { DockedEditorUndo } from "./513/C-Day-10-undo.tsx";
import { SharedFuture } from "./513/S-Day-future.tsx";
import { OneListFull } from "./513/A-Day-11-full.tsx";
import { OneListFullSymptoms } from "./513/A-Day-12-full-symptoms.tsx";
import { OneListFullMood } from "./513/A-Day-13-full-mood.tsx";
import { OneListFullDischarge } from "./513/A-Day-14-full-discharge.tsx";
import { OneListFullFlow } from "./513/A-Day-15-full-flow.tsx";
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
        },
      },
      {
        letter: "A",
        name: "One list",
        pitch:
          "Five rows in one card open in place, one at a time. A chosen answer has its fill and a check badge, also on a photo. A blank row shows only its name. A failed save and Undo sit in a band at the bottom, and the list ends above it.",
        tradeOffs:
          "Opening a field pushes the rows below it down. Discharge, the last row, scrolls while a message shows.",
        frames: {
          "513·A-Day-1-empty": OneListEmpty,
          "513·A-Day-2-logged": OneListLogged,
          "513·A-Day-3-from-today": OneListFromToday,
          "513·A-Day-4-symptoms": OneListSymptoms,
          "513·A-Day-5-discharge-one": OneListDischargeOne,
          "513·A-Day-6-discharge-several": OneListDischargeSeveral,
          "513·A-Day-7-none-noticed": OneListNoneNoticed,
          "513·A-Day-8-slow": OneListSlow,
          "513·A-Day-9-failed": OneListFailed,
          "513·A-Day-10-undo": OneListUndo,
          "513·A-Day-11-full": OneListFull,
          "513·A-Day-12-full-symptoms": OneListFullSymptoms,
          "513·A-Day-13-full-mood": OneListFullMood,
          "513·A-Day-14-full-discharge": OneListFullDischarge,
          "513·A-Day-15-full-flow": OneListFullFlow,
        },
      },
      {
        letter: "B",
        name: "Own cards",
        pitch:
          "Each field is its own card and a blank one says “Add”. A chosen answer has its fill and an outline. Discharge photos fill half the width. A failed save and Undo sit under the date.",
        tradeOffs:
          "The large photos make Discharge scroll. The outline looks like keyboard focus, segments still need their check, and a message moves the page down when it appears.",
        frames: {
          "513·B-Day-1-empty": OwnCardsEmpty,
          "513·B-Day-2-logged": OwnCardsLogged,
          "513·B-Day-3-from-today": OwnCardsFromToday,
          "513·B-Day-4-symptoms": OwnCardsSymptoms,
          "513·B-Day-5-discharge-one": OwnCardsDischargeOne,
          "513·B-Day-6-discharge-several": OwnCardsDischargeSeveral,
          "513·B-Day-7-none-noticed": OwnCardsNoneNoticed,
          "513·B-Day-8-slow": OwnCardsSlow,
          "513·B-Day-9-failed": OwnCardsFailed,
          "513·B-Day-10-undo": OwnCardsUndo,
        },
      },
      {
        letter: "C",
        name: "Docked editor",
        pitch:
          "The five answers stay in view while a panel at the bottom edits the chosen row. A check stands before the label of a chosen answer and never on a photo. Messages sit at the top of the panel.",
        tradeOffs:
          "A panel inside a sheet is a second layer to close. On a short phone the panel covers part of the list, and the check before a label is small.",
        frames: {
          "513·C-Day-1-empty": DockedEditorEmpty,
          "513·C-Day-2-logged": DockedEditorLogged,
          "513·C-Day-3-from-today": DockedEditorFromToday,
          "513·C-Day-4-symptoms": DockedEditorSymptoms,
          "513·C-Day-5-discharge-one": DockedEditorDischargeOne,
          "513·C-Day-6-discharge-several": DockedEditorDischargeSeveral,
          "513·C-Day-7-none-noticed": DockedEditorNoneNoticed,
          "513·C-Day-8-slow": DockedEditorSlow,
          "513·C-Day-9-failed": DockedEditorFailed,
          "513·C-Day-10-undo": DockedEditorUndo,
        },
      },
      {
        letter: "S",
        name: "Shared",
        pitch:
          "The state every direction shares: a future day has no fields and no Record period.",
        tradeOffs: "None.",
        frames: {
          "513·S-Day-future": SharedFuture,
        },
      },
    ],
  },
};
