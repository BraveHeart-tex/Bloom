import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";

export function FormNoneUsed() {
  return (
    <DraftDay look="tappable" encounters={[]}>
      <DraftForm look="short" answers={{ methods: ["no-method-used"] }} />
    </DraftDay>
  );
}
