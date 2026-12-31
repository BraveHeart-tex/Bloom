import { FirstDayQuestion } from "./draft-one-question.tsx";
import { lastDay } from "./story.ts";

export function OneQuestionFilled() {
  return <FirstDayQuestion end={lastDay} />;
}
