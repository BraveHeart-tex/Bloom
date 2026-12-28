import type { LabTickets } from "./lab.tsx";
import { TuckedAdjacentWeeks } from "./398/A-Calendar-1-adjacent-weeks.tsx";
import { FitsThePhoneDecember } from "./414/A-Calendar-1-december.tsx";
import { FitsThePhoneLongMonth } from "./414/A-Calendar-2-long-month.tsx";
import { FitsThePhoneEnlargedText } from "./414/A-Calendar-3-enlarged-text.tsx";
import { FitsThePhoneToday } from "./414/A-Today-3-window.tsx";
import { FitsThePhoneInsights } from "./414/A-Insights.tsx";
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
