import type { ReactNode } from "react";
import { Drawer, DrawerContent } from "#ui/drawer";
import { historyTimeOf } from "../../src/app/history-time.ts";
import {
  MarkHistory,
  RemoveHistoryMark,
} from "../../src/app/incomplete-history.tsx";
import { questionSheetClassName } from "../../src/app/split-question.tsx";
import { account, recorded, type Stretch } from "./stretches.ts";

const doNothing = () => undefined;
const isSavingRef = { current: false };

export const dottedOutline = "border-2 border-dotted border-muted-foreground";

export function QuestionDrawer({ children }: { readonly children: ReactNode }) {
  return (
    <Drawer open>
      <DrawerContent className={questionSheetClassName}>
        {children}
      </DrawerContent>
    </Drawer>
  );
}

function sheetOf(Sheet: typeof MarkHistory) {
  return function StretchSheet({ stretch }: { readonly stretch: Stretch }) {
    const time = historyTimeOf(stretch.to, recorded);
    return (
      <QuestionDrawer>
        {time && (
          <Sheet
            account={account}
            isSavingRef={isSavingRef}
            time={time}
            onSaved={doNothing}
            onCancel={doNothing}
          />
        )}
      </QuestionDrawer>
    );
  };
}

export const MarkSheet = sheetOf(MarkHistory);
export const RemoveSheet = sheetOf(RemoveHistoryMark);
