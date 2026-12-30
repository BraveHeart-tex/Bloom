import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";

export function FormNoneUsed() {
  return (
    <DraftDay encounters={[]}>
      <DraftForm answers={{ methods: ["no-method-used"] }} />
    </DraftDay>
  );
}
