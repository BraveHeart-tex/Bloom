import type { LabTickets } from "./lab.tsx";
import { TuckedAdjacentWeeks } from "./398/A-Calendar-1-adjacent-weeks.tsx";
import { FitsThePhoneDecember } from "./414/A-Calendar-1-december.tsx";
import { FitsThePhoneLongMonth } from "./414/A-Calendar-2-long-month.tsx";
import { FitsThePhoneEnlargedText } from "./414/A-Calendar-3-enlarged-text.tsx";
import { FitsThePhoneToday } from "./414/A-Today-3-window.tsx";
import { FitsThePhoneInsights } from "./414/A-Insights.tsx";
import { OneSmallerTitleDecember } from "./414/B-Calendar-1-december.tsx";
import { OneSmallerTitleLongMonth } from "./414/B-Calendar-2-long-month.tsx";
import { OneSmallerTitleEnlargedText } from "./414/B-Calendar-3-enlarged-text.tsx";
import { OneSmallerTitleToday } from "./414/B-Today-3-window.tsx";
import { OneSmallerTitleInsights } from "./414/B-Insights.tsx";
import { QuietYearDecember } from "./414/C-Calendar-1-december.tsx";
import { QuietYearLongMonth } from "./414/C-Calendar-2-long-month.tsx";
import { QuietYearEnlargedText } from "./414/C-Calendar-3-enlarged-text.tsx";
import { QuietYearToday } from "./414/C-Today-3-window.tsx";
import { QuietYearInsights } from "./414/C-Insights.tsx";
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
          "414·A-Calendar-2-long-month": FitsThePhoneLongMonth,
          "414·A-Calendar-3-enlarged-text": FitsThePhoneEnlargedText,
          "414·A-Today-3-window": FitsThePhoneToday,
          "414·A-Insights": FitsThePhoneInsights,
        },
      },
      {
        letter: "B",
        name: "One smaller title",
        pitch:
          "Titles are 26 px and Today’s date is 32 px on every phone, so there is one set of sizes. Day numbers grow to 18 px and key labels to 16 px, so the days lead.",
        tradeOffs:
          "Changes the approved look on every phone, and Calendar’s title is quieter.",
        frames: {
          "414·B-Calendar-1-december": OneSmallerTitleDecember,
          "414·B-Calendar-2-long-month": OneSmallerTitleLongMonth,
          "414·B-Calendar-3-enlarged-text": OneSmallerTitleEnlargedText,
          "414·B-Today-3-window": OneSmallerTitleToday,
          "414·B-Insights": OneSmallerTitleInsights,
        },
      },
      {
        letter: "C",
        name: "Quiet year",
        pitch:
          "The month keeps its full 32 px at every width and only the year shrinks, to 17 px. Today and Insights stay as approved. Key labels grow to 16 px.",
        tradeOffs:
          "September 2026 fits at 360 px with about 3 px to spare, the month controls move 4 px closer together, and Today’s date still breaks onto a second line on a narrow phone.",
        frames: {
          "414·C-Calendar-1-december": QuietYearDecember,
          "414·C-Calendar-2-long-month": QuietYearLongMonth,
          "414·C-Calendar-3-enlarged-text": QuietYearEnlargedText,
          "414·C-Today-3-window": QuietYearToday,
          "414·C-Insights": QuietYearInsights,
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
