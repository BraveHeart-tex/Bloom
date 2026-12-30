import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { BandAlert } from "../../src/app/message-band.tsx";
import { Button } from "#ui/button";
import { detailed, two } from "./encounters.ts";

export function FormNotSaved() {
  return (
    <DraftDay look="tappable" encounters={two}>
      <DraftForm
        look="short"
        answers={detailed}
        status="not-saved"
        band={
          <BandAlert
            title="Encounter wasn’t saved"
            detail="Your answers are still here."
          >
            <Button size="compact" className="px-5 font-black shadow-none">
              Retry
            </Button>
          </BandAlert>
        }
      />
    </DraftDay>
  );
}
