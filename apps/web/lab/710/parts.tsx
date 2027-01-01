import { ChevronIcon, InfoIcon } from "#ui/icons";
import { RowIcon } from "../685/parts.tsx";
import type { Row } from "./story.ts";

export const how = "How this is estimated";

export function ExpectedDate({
  date,
  onExplain,
}: {
  readonly date: string;
  readonly onExplain: () => void;
}) {
  return (
    <div className="relative flex items-center text-lg font-extrabold text-muted-foreground">
      <p>{date}</p>
      <button
        type="button"
        aria-label={how}
        onClick={onExplain}
        className="-my-2.5 -mr-3 flex size-11 shrink-0 items-center justify-center text-accent-foreground"
      >
        <span className="flex size-6 items-center justify-center rounded-full bg-card">
          <InfoIcon />
        </span>
      </button>
    </div>
  );
}

export function MoreEstimates({
  rows,
  onOpen,
}: {
  readonly rows: readonly Row[];
  readonly onOpen: (name: string) => void;
}) {
  return (
    <section
      aria-labelledby="more-estimates"
      className="flex flex-col gap-3 self-stretch"
    >
      <h2 id="more-estimates" className="text-2xl font-black">
        More estimates
      </h2>
      <ul className="divide-y divide-border rounded-2xl bg-card shadow-card">
        {rows.map(({ name, value }) => (
          <li key={name}>
            <button
              type="button"
              onClick={() => {
                onOpen(name);
              }}
              className="flex min-h-14.5 w-full items-center gap-3 py-2 pr-3 pl-3.5 text-left"
            >
              <RowIcon name={name} />
              <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-bold">{name}</span>{" "}
                <span className="text-md font-bold text-muted-foreground">
                  {value}
                </span>
              </span>
              <span className="text-muted-foreground">
                <ChevronIcon />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {rows.some(({ answer }) => answer.result) && (
        <p className="mx-1 text-sm font-bold text-muted-foreground">
          Don’t use these to prevent pregnancy.
        </p>
      )}
    </section>
  );
}
