import type { ReactNode } from "react";
import { CheckIcon } from "#ui/icons";

export type Readiness = "not-yet" | "preparing" | "ready" | "failed";

export const looks: Record<
  Readiness,
  { readonly tint: string; readonly glyph: ReactNode }
> = {
  "not-yet": {
    tint: "bg-muted text-muted-foreground",
    glyph: (
      <Glyph>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </Glyph>
    ),
  },
  preparing: {
    tint: "bg-sky text-sky-foreground",
    glyph: (
      <Glyph>
        <path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14" />
      </Glyph>
    ),
  },
  ready: {
    tint: "bg-mint text-mint-foreground",
    glyph: <CheckIcon className="size-4.5" strokeWidth="3" />,
  },
  failed: {
    tint: "bg-blush text-destructive",
    glyph: <span className="text-xl font-black">!</span>,
  },
};

function Glyph({ children }: { readonly children: ReactNode }) {
  return (
    <svg
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}
