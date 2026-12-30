import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";

export function ShortFormNew() {
  return (
    <DraftDay look="tappable" encounters={[]}>
      <DraftForm look="short" />
    </DraftDay>
  );
}
