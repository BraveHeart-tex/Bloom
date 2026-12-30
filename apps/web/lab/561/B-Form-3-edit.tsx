import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { detailed, two } from "./encounters.ts";

export function ShortFormEdit() {
  return (
    <DraftDay look="tappable" encounters={two}>
      <DraftForm look="short" answers={detailed} isEdit />
    </DraftDay>
  );
}
