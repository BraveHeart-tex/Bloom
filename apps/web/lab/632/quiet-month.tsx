import { formatCalendarDate } from "@bloom/domain";
import type { CalendarDate } from "@bloom/domain";
import { Button } from "#ui/button";
import { Companion } from "#ui/companion";

export function QuietMonth({ month }: { readonly month: CalendarDate }) {
  return (
    <section
      aria-labelledby="quiet-month"
      className="-mx-2.5 flex items-center gap-3 self-stretch rounded-2xl bg-card py-3 pr-4.5 pl-3 text-card-foreground shadow-card"
    >
      <Companion pose="waving" className="size-28 shrink-0" />
      <div className="flex flex-1 flex-col items-start gap-2.5">
        <h2 id="quiet-month" className="text-xl leading-[1.3] font-black">
          Nothing in {formatCalendarDate(month, { month: "long" })} yet
        </h2>
        <Button size="compact" className="px-5 font-black">
          Log today
        </Button>
      </div>
    </section>
  );
}
