import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { detailed, two } from "./encounters.ts";

export function ShortFormEdit() {
  return (
    <DraftDay encounters={two}>
      <DraftForm answers={detailed} isEdit />
    </DraftDay>
  );
}
