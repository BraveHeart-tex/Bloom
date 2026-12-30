import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { detailed, two } from "./encounters.ts";

export function ShortFormCleared() {
  return (
    <DraftDay encounters={two}>
      <DraftForm
        isEdit
        recorded={detailed}
        answers={{ activity: "partnered", methods: ["contraceptive-pill"] }}
      />
    </DraftDay>
  );
}
