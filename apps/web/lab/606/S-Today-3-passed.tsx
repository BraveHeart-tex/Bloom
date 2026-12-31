import { Button } from "#ui/button";
import { PlusIcon } from "#ui/icons";
import { DraftToday, Headline } from "./draft-today.tsx";
import { afterDay } from "./parts.tsx";

export function OneDayPassed() {
  return (
    <DraftToday
      today={afterDay}
      pose="thinking"
      focal={
        <Headline above="Your estimate was around July 22">
          Has your period started?
        </Headline>
      }
    >
      <div className="flex flex-col items-center gap-2.5 self-stretch">
        <Button className="w-full">
          <PlusIcon />
          Log period
        </Button>
        <Button variant="secondary" className="w-full">
          Not yet
        </Button>
        <p className="text-sm font-bold text-muted-foreground">
          Not yet keeps your history as it is.
        </p>
      </div>
    </DraftToday>
  );
}
