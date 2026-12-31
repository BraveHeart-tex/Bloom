import { DraftToday } from "./draft-today.tsx";
import { plainAnswer } from "./looks.tsx";
import { more } from "./story.ts";

export function PlainMoreList() {
  return <DraftToday scene={more} look={plainAnswer} />;
}
