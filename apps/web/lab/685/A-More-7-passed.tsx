import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { morePassed } from "./story.ts";

export function PlainMorePassed() {
  return <DraftToday scene={morePassed} look={plainAnswer} />;
}
