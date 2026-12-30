import { Drawer, DrawerContent, DrawerTitle } from "#ui/drawer";
import { monthDay } from "../../src/app/dates.ts";
import { SaveActions } from "../../src/app/period-saving.tsx";
import { day, detailed, two } from "./encounters.ts";
import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";

const doNothing = () => undefined;
const saveNothing = () => Promise.resolve();

interface Problem {
  readonly title: string;
  readonly detail: string;
  readonly canRetry?: boolean;
}

export function DraftDelete({ problem }: { readonly problem?: Problem }) {
  return (
    <DraftDay look="tappable" encounters={two}>
      <DraftForm look="short" answers={detailed} isEdit>
        <Drawer open>
          <DrawerContent className="gap-5 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))]">
            <div className="-mb-4">
              <DrawerTitle>Delete this encounter?</DrawerTitle>
            </div>
            <p className="leading-[1.45] text-muted-foreground">
              The partnered encounter on {monthDay(day)} will be removed from
              your history. This can’t be undone.
            </p>
            <SaveActions
              name="Delete encounter"
              variant="destructive"
              saving={{
                problem,
                attempt: 0,
                clearProblem: doNothing,
                save: saveNothing,
              }}
              onCancel={doNothing}
            />
          </DrawerContent>
        </Drawer>
      </DraftForm>
    </DraftDay>
  );
}
