import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { detailed } from "./encounters.ts";

export function AllOpenFormMethods() {
  return (
    <DraftDay look="row-actions" encounters={[]}>
      <DraftForm
        look="all-open"
        answers={detailed}
        isOpened
        startsAt="protection"
      />
    </DraftDay>
  );
}
