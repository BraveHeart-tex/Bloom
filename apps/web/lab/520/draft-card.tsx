import { Button } from "#ui/button";
import { DraftSettings } from "./draft-settings.tsx";
import { looks, type Readiness } from "./readiness.tsx";

const words: Record<Readiness, { headline: string; line: string }> = {
  "not-yet": {
    headline: "Not ready for offline use yet",
    line: "Keep Bloom open while you’re online to get it ready.",
  },
  preparing: {
    headline: "Getting ready for offline use",
    line: "Keep Bloom open and stay online until this is done.",
  },
  ready: {
    headline: "Ready for offline use",
    line: "Bloom opens without internet. This is not a backup of your history.",
  },
  failed: {
    headline: "Couldn’t get ready for offline use",
    line: "Something didn’t download. Check your connection, then try again. Tracking still works.",
  },
};

export function DraftCard({ readiness }: { readonly readiness: Readiness }) {
  const { tint, glyph } = looks[readiness];
  const { headline, line } = words[readiness];
  return (
    <DraftSettings>
      <section className="flex flex-col gap-1.5" aria-labelledby="offline-use">
        <h2
          id="offline-use"
          className="ml-3.5 text-xs font-black tracking-[0.06em] text-muted-foreground uppercase"
        >
          Offline use
        </h2>
        <div className="flex flex-col gap-3 rounded-xl bg-card p-3.5 shadow-card">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className={`flex size-10 shrink-0 items-center justify-center rounded-full ${tint}`}
            >
              {glyph}
            </span>
            <div role="status" className="min-w-0 flex-1">
              <p className="leading-[1.3] font-extrabold">{headline}</p>
              <p className="text-sm leading-[1.35] font-semibold text-muted-foreground">
                {line}
              </p>
            </div>
          </div>
          {readiness === "failed" && (
            <Button variant="secondary" size="compact">
              Try again
            </Button>
          )}
        </div>
      </section>
    </DraftSettings>
  );
}
