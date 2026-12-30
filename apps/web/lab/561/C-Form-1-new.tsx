import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";

export function GroupRowsFormNew() {
  return (
    <DraftDay look="under-period" encounters={[]}>
      <DraftForm look="group-rows" />
    </DraftDay>
  );
}
