import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { detailed, two } from "./encounters.ts";

export function GroupRowsFormEdit() {
  return (
    <DraftDay look="under-period" encounters={two}>
      <DraftForm look="group-rows" answers={detailed} isEdit />
    </DraftDay>
  );
}
