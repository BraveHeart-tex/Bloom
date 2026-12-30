import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { detailed, two } from "./encounters.ts";

export function FormSaving() {
  return (
    <DraftDay look="tappable" encounters={two}>
      <DraftForm look="short" answers={detailed} status="saving" />
    </DraftDay>
  );
}
