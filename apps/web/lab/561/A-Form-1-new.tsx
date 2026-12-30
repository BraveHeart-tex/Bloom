import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";

export function AllOpenFormNew() {
  return (
    <DraftDay look="row-actions" encounters={[]}>
      <DraftForm look="all-open" />
    </DraftDay>
  );
}
