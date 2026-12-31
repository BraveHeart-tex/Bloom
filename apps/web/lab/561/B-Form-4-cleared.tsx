import { methodDrawings } from "../../src/app/method-drawings.tsx";
import { DraftDay } from "./draft-day.tsx";
import { DraftForm } from "./draft-form.tsx";
import { two } from "./encounters.ts";
import { Inserted } from "./inserted.tsx";

function firstOfTheChosen(host: HTMLElement) {
  const chosen = document.querySelector("[aria-label='Chosen methods']");
  chosen?.prepend(host);
  return chosen !== null;
}

export function ShortFormCleared() {
  const { label, drawing } = methodDrawings.condom;
  return (
    <DraftDay encounters={two}>
      <DraftForm
        answers={{ activity: "partnered", methods: ["contraceptive-pill"] }}
      />
      <Inserted place={firstOfTheChosen}>
        <button
          type="button"
          aria-pressed="false"
          className="flex min-h-14 min-w-0 items-center gap-2 rounded-lg bg-card-muted px-2 py-1.5 text-left text-sm leading-[1.2] font-bold"
        >
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-sky text-sky-foreground"
          >
            <svg
              className="size-5.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {drawing}
            </svg>
          </span>
          {label}
        </button>
      </Inserted>
    </DraftDay>
  );
}
