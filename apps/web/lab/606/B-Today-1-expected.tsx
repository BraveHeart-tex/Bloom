import { Button } from "#ui/button";
import { DraftExpected } from "./draft-expected.tsx";

export function SentenceExpected() {
  return (
    <DraftExpected>
      <h1 className="relative max-w-80 text-5xl font-black">
        Your period may start around July 22
      </h1>
      <Button
        variant="link"
        size="compact"
        className="relative mt-1.5 font-extrabold underline"
      >
        How this is estimated
      </Button>
    </DraftExpected>
  );
}
