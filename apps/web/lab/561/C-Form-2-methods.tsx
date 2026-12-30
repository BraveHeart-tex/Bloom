import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { detailed } from "./encounters.ts";

export function GroupRowsFormMethods() {
  return (
    <DraftDay look="under-period" encounters={[]}>
      <DraftForm
        look="group-rows"
        answers={detailed}
        isOpened
        startsAt="protection"
      />
    </DraftDay>
  );
}
