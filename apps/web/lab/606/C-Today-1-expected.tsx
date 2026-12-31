import { DraftExpected } from "./draft-expected.tsx";
import { Headline } from "./draft-today.tsx";
import { beforeDay, DayStrip, InfoButton } from "./parts.tsx";

export function FortnightExpected() {
  return (
    <DraftExpected>
      <Headline
        above="Your period may start around"
        action={<InfoButton className="-my-2.5 -mr-3" />}
      >
        July 22
      </Headline>
      <DayStrip today={beforeDay} length={14} />
    </DraftExpected>
  );
}
