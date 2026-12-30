import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { detailed } from "./encounters.ts";

export function ShortFormMethods() {
  return (
    <DraftDay look="tappable" encounters={[]}>
      <DraftForm
        look="short"
        answers={detailed}
        isOpened
        startsAt="protection"
      />
    </DraftDay>
  );
}
