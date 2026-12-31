import { Button } from "#ui/button";
import { DraftSettings } from "./draft-settings.tsx";
import { looks, type Readiness } from "./readiness.tsx";

const words: Record<Readiness, { status: string; line: string }> = {
  "not-yet": {
    status: "Not ready to open offline yet",
    line: "Keep Bloom open while you’re online.",
  },
  preparing: {
    status: "Getting ready to open offline",
    line: "Keep Bloom open and stay online.",
  },
  ready: {
    status: "Ready to open offline",
    line: "This is not a backup of your history.",
  },
  failed: {
    status: "Not ready to open offline",
    line: "Something didn’t download. Check your connection, then try again.",
  },
};

export function DraftFooter({ readiness }: { readonly readiness: Readiness }) {
  const { tint, glyph } = looks[readiness];
  const { status, line } = words[readiness];
  return (
    <DraftSettings isLast>
      <div className="mt-auto flex flex-col items-center gap-2 pt-6 text-center">
        <span
          aria-hidden="true"
          className={`flex size-8 items-center justify-center rounded-full ${tint}`}
        >
          {glyph}
        </span>
        <div role="status" className="max-w-70">
          <p className="text-sm font-extrabold">{status}</p>
          <p className="text-xs leading-[1.35] font-bold text-muted-foreground">
            {line}
          </p>
        </div>
        {readiness === "failed" && (
          <Button variant="secondary" size="compact">
            Try again
          </Button>
        )}
      </div>
    </DraftSettings>
  );
}
