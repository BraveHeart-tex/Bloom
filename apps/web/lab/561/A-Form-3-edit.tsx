import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { detailed, two } from "./encounters.ts";

export function AllOpenFormEdit() {
  return (
    <DraftDay look="row-actions" encounters={two}>
      <DraftForm look="all-open" answers={detailed} isEdit />
    </DraftDay>
  );
}
