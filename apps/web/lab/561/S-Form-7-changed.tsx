import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { BandAlert } from "../../src/app/message-band.tsx";
import { detailed, two } from "./encounters.ts";

export function FormChanged() {
  return (
    <DraftDay look="tappable" encounters={two}>
      <DraftForm
        look="short"
        answers={detailed}
        isEdit
        isRefused
        status="not-saved"
        band={
          <BandAlert
            title="This encounter changed in another tab"
            detail="Nothing was saved. Cancel to see the change."
          >
            {null}
          </BandAlert>
        }
      />
    </DraftDay>
  );
}
