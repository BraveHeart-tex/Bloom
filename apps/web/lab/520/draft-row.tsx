import { Button } from "#ui/button";
import { DraftSettings } from "./draft-settings.tsx";
import { looks, type Readiness } from "./readiness.tsx";

const words: Record<Readiness, { value: string; note: string }> = {
  "not-yet": {
    value: "Not ready yet",
    note: "Keep Bloom open while you’re online to get it ready.",
  },
  preparing: {
    value: "Getting ready",
    note: "Keep Bloom open and stay online until this is done.",
  },
  ready: {
    value: "Ready",
    note: "Bloom opens without internet. This is not a backup of your history.",
  },
  failed: {
    value: "Not ready",
    note: "Something didn’t download. Check your connection, then try again. Tracking still works.",
  },
};

export function DraftRow({ readiness }: { readonly readiness: Readiness }) {
  const { tint, glyph } = looks[readiness];
  const { value, note } = words[readiness];
  return (
    <DraftSettings>
      <section className="flex flex-col gap-1.5" aria-labelledby="offline-use">
        <h2
          id="offline-use"
          className="ml-3.5 text-xs font-black tracking-[0.06em] text-muted-foreground uppercase"
        >
          This app
        </h2>
        <div className="divide-y divide-border rounded-xl bg-card shadow-card">
          <div className="flex min-h-13 items-center gap-3 pr-3.5 pl-3 font-bold">
            <span
              aria-hidden="true"
              className={`flex size-8 shrink-0 items-center justify-center rounded-sm ${tint}`}
            >
              {glyph}
            </span>
            <span className="flex-1">Offline use</span>
            <span role="status" className="text-md text-muted-foreground">
              {value}
            </span>
          </div>
          {readiness === "failed" && (
            <Button variant="ghost" size="compact" className="w-full">
              Try again
            </Button>
          )}
        </div>
        <p className="mx-3.5 text-xs leading-[1.35] font-bold text-muted-foreground">
          {note}
        </p>
      </section>
    </DraftSettings>
  );
}
