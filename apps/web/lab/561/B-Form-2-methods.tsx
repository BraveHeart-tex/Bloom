import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { detailed } from "./encounters.ts";

export function ShortFormMethods() {
  return (
    <DraftDay encounters={[]}>
      <DraftForm answers={detailed} isOpened startsAt="protection" />
    </DraftDay>
  );
}
